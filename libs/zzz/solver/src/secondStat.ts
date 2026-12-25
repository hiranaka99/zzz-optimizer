import type { Progress } from '@genshin-optimizer/game-opt/solver'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import {
  createOptimizeRequest,
  createSecondRequest,
  type OptimizeRequestArgs,
} from './config'
import { createSecondScorer } from './hitValues'
import { decodeBuild, type SolvedBuild } from './request'
import type { OptimizeRunner } from './runner.mjs'
import { scoreTolerance } from './tolerance'

type ScoredBuild = SolvedBuild & { secondValue: number }

/**
 * Finds the best builds, and of those that score the same the ones with the most
 * of the `secondStat`. The score always comes first, so no build of the result
 * gives up any of it for the stat.
 * @param isStopped Whether the player ended the search, which then keeps what
 * either step found
 */
export async function findWithSecondStat(
  args: OptimizeRequestArgs,
  run: OptimizeRunner['run'],
  onProgress: (progress: Progress) => void,
  isStopped: () => boolean
): Promise<ScoredBuild[]> {
  const { numOfBuilds } = args
  const score = createSecondScorer(args)
  const inOrder = createOrder(args)
  const known = new Map<string, ScoredBuild>()
  const add = (found: Awaited<ReturnType<OptimizeRunner['run']>>) => {
    for (const result of found) {
      const build = decodeBuild(result)
      const [value, secondValue] = score(build)
      known.set(result.ids.join(), { ...build, value, secondValue })
    }
  }

  let first: Progress = {
    computed: 0,
    failed: 0,
    skipped: 0,
    remaining: 0,
    total: 0,
  }
  const found = await run(createOptimizeRequest(args), (progress) => {
    first = progress
    // Every combination is gone through once more in the second step.
    const { remaining, total } = progress
    onProgress({
      ...progress,
      remaining: remaining + total,
      total: 2 * total,
    })
  })
  add(found)
  const best = found[0]?.value
  const least = best - scoreTolerance(best)
  const equal = [...known.values()].filter(({ value }) => value >= least)
  if (!first.remaining && equal.length < numOfBuilds)
    // They are all that reach the best score, if any build does.
    onProgress(first)
  else if (!isStopped()) {
    const done = first
    // Those found already have at least this much of the stat.
    const second = Math.min(...equal.map(({ secondValue }) => secondValue))
    add(
      await run(
        createSecondRequest(args, least, second - scoreTolerance(second)),
        ({ computed, failed, skipped, remaining, total }) =>
          onProgress({
            computed: done.computed + computed,
            failed: done.failed + failed,
            skipped: done.skipped + skipped,
            remaining,
            total: done.total + total,
            // What the player waits for is the score, and it is final now.
            best,
          })
      )
    )
  }
  return inOrder([...known.values()]).slice(0, numOfBuilds)
}

/**
 * Sorts by score, then by the second stat, then by the order of the gear, as any
 * search does with equal builds.
 */
function createOrder({ wengines, discsBySlot }: OptimizeRequestArgs) {
  const ranks = [
    wengines,
    ...allDiscSlotKeys.map((slot) => discsBySlot[slot]),
  ].map((items) => new Map(items.map(({ id }, i) => [id, i])))
  const gear = ({ wengineId, discIds }: SolvedBuild) =>
    [wengineId, ...allDiscSlotKeys.map((slot) => discIds[slot])].map(
      (id, i) => ranks[i].get(id)!
    )
  function byGear(a: SolvedBuild, b: SolvedBuild) {
    const other = gear(b)
    for (const [i, rank] of gear(a).entries())
      if (rank !== other[i]) return rank - other[i]
    return 0
  }
  return (builds: ScoredBuild[]) =>
    groupEqual(builds, ({ value }) => value).flatMap((group) =>
      groupEqual(group, ({ secondValue }) => secondValue).flatMap((equal) =>
        equal.sort(byGear)
      )
    )
}

/**
 * Splits the items into groups of the same value, highest first. Each group
 * counts from its highest value. Comparing two items at a time instead could
 * find that a equals b and b equals c, but not that a equals c.
 */
function groupEqual<T>(items: readonly T[], read: (item: T) => number) {
  const groups: T[][] = []
  let least = Number.POSITIVE_INFINITY
  for (const item of [...items].sort((a, b) => read(b) - read(a))) {
    const value = read(item)
    if (value < least || !groups.length) {
      groups.push([])
      least = value - scoreTolerance(value)
    }
    groups.at(-1)!.push(item)
  }
  return groups
}
