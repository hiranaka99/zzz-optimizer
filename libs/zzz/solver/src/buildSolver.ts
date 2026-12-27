import { toPercent } from '@genshin-optimizer/common/util'
import type { Progress } from '@genshin-optimizer/game-opt/solver'
import { type StatFilter, StatFilterTagToTag } from '@genshin-optimizer/zzz/db'
import { calculatorForWengines } from '@genshin-optimizer/zzz/formula'
import { stopWhileLoading } from '@genshin-optimizer/zzz/solver/backend'
import {
  type CreateSolverConfigArgs,
  createOptimizeRequest,
  type TargetFrame,
} from './config'
import { createHitScorer } from './hitValues'
import { decodeBuild, type SolvedBuild } from './request'
import { OptimizeRunner, type SolverOptions } from './runner.mjs'
import { findWithSecondStat } from './secondStat'
import { limitMinimum, limitSign } from './tolerance'

export type BuildSolverArgs = Pick<
  CreateSolverConfigArgs,
  | 'characterKey'
  | 'calc'
  | 'hitFrames'
  | 'secondStat'
  | 'setFilter2'
  | 'setFilter4'
  | 'wengines'
  | 'discsBySlot'
  | 'numWorkers'
  | 'numOfBuilds'
> & {
  /** The hits whose total by their counts is the score. */
  target: readonly TargetFrame[]
  /** Every saved limit. Those switched off are ignored. */
  statFilters: StatFilter[]
  allowRainbow: boolean
}

export type LimitCheck = {
  /** Position in the given stat filters. */
  index: number
  filter: StatFilter
  /** Best value any build reaches with the other filters, but no other limit. */
  reachable: number
  blocks: boolean
}

/**
 * Finds builds in a worker. It does one thing at a time: a new call cancels an
 * unfinished one. The promise of a cancelled call rejects straight away.
 */
export type BuildSolver = {
  /**
   * The best builds, best first. Of equal builds, the ones with the most of the
   * `secondStat` win, if there is one, and then the earliest gear.
   */
  findBuilds(
    args: BuildSolverArgs,
    onProgress: (progress: Progress) => void
  ): Promise<SolvedBuild[]>
  /**
   * Finds out which stat limits rule out every build, by optimizing for each
   * limited stat alone. Gives nothing if the set rules already allow no build.
   */
  checkLimits(
    args: Omit<
      BuildSolverArgs,
      'target' | 'hitFrames' | 'secondStat' | 'numOfBuilds'
    >
  ): Promise<LimitCheck[] | undefined>
  /** Ends `findBuilds` early. It still resolves, with the best builds so far. */
  stop(): void
  /** Ends the call in progress, if any, and frees the workers. */
  cancel(): void
}

export function createBuildSolver(options?: SolverOptions): BuildSolver {
  const runner = new OptimizeRunner(options)
  const canStopLoading = !!options?.experimentalBackend || stopWhileLoading
  let current: AbortController | undefined
  let stopped = false
  let stopLoading: (() => void) | undefined

  function cancel() {
    stopLoading = undefined
    current?.abort()
    current = undefined
    runner.terminate()
  }

  async function start<T>(work: (signal: AbortSignal) => Promise<T>) {
    // Keep idle workers, which the next call can reuse.
    if (current) cancel()
    const own = new AbortController()
    current = own
    stopped = false
    const { signal } = own
    try {
      // Loading sheets can't be interrupted, so don't wait for it to end.
      return await Promise.race([
        work(signal),
        new Promise<never>((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason))
        }),
      ])
    } finally {
      if (current === own) {
        current = undefined
        stopLoading = undefined
      }
    }
  }

  async function loadSheets<
    T extends Pick<BuildSolverArgs, 'calc' | 'wengines'>,
  >(args: T, signal: AbortSignal): Promise<T> {
    const keys = new Set(args.wengines.map(({ key }) => key))
    const calc = await calculatorForWengines(args.calc, [...keys])
    signal.throwIfAborted()
    return { ...args, calc }
  }

  return {
    cancel,
    stop() {
      stopped = true
      stopLoading?.()
      runner.stop()
    },
    findBuilds: (args, onProgress) =>
      start(async (signal) => {
        const sheets = loadSheets(args, signal)
        // The default coordinator still dispatches after loading sheets.
        const loaded = canStopLoading
          ? await Promise.race([
              sheets,
              new Promise<undefined>((resolve) => {
                stopLoading = () => resolve(undefined)
              }),
            ])
          : await sheets
        signal.throwIfAborted()
        stopLoading = undefined
        if (!loaded || (canStopLoading && stopped)) return []
        const { target, statFilters, ...rest } = loaded
        const request = {
          ...rest,
          frames: target,
          statFilters: statFilters.filter(({ disabled }) => !disabled),
        }
        const scoreHits = createHitScorer(request)
        const run: typeof runner.run = async (request, onProgress) => {
          signal.throwIfAborted()
          return runner.run(request, onProgress)
        }
        const builds = request.secondStat
          ? await findWithSecondStat(request, run, onProgress, () => stopped)
          : (await run(createOptimizeRequest(request), onProgress)).map(
              decodeBuild
            )
        return scoreHits
          ? builds.map((build) => ({ ...build, hitValues: scoreHits(build) }))
          : builds
      }),
    checkLimits: (args) =>
      start(async (signal) => {
        // A search passes these along, but a limited stat has none of them.
        const loaded = await loadSheets(
          { ...args, hitFrames: undefined, secondStat: undefined },
          signal
        )
        const checks: LimitCheck[] = []
        for (const [index, filter] of args.statFilters.entries()) {
          if (filter.disabled) continue
          const { tag } = filter
          const sign = limitSign(filter)
          const [best] = await runner.run(
            createOptimizeRequest({
              ...loaded,
              frames: [{ tag: StatFilterTagToTag(tag), multiplier: sign }],
              statFilters: [],
              numOfBuilds: 1,
            }),
            () => {}
          )
          signal.throwIfAborted()
          if (!best) return
          checks.push({
            index,
            filter,
            reachable: toPercent(best.value * sign, tag.q),
            blocks: best.value < limitMinimum(filter),
          })
        }
        return checks
      }),
  }
}
