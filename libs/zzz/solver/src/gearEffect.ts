import { objMap } from '@genshin-optimizer/common/util'
import {
  type Candidate,
  computeCndRanges,
  prune,
} from '@genshin-optimizer/pando/engine'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import { calculatorForWengines } from '@genshin-optimizer/zzz/formula'
import type { BuildSolverArgs } from './buildSolver'
import { buildDetachedSolverBase } from './config'
import { rainbowFilter, setsInBuilds } from './filters'
import { discStats, readStats, wengineCandidate } from './request'
import { scoreTolerance } from './tolerance'

export type GearEffectArgs = Pick<
  BuildSolverArgs,
  | 'characterKey'
  | 'calc'
  | 'target'
  | 'setFilter2'
  | 'setFilter4'
  | 'allowRainbow'
  | 'wengines'
  | 'discsBySlot'
>

/**
 * Whether a choice between the gear can change what the target comes to. It
 * can't if a buff is off, or if every build passes its cap. Stat limits don't
 * matter, as they only rule out builds.
 *
 * This compares bounds instead of builds, which takes no search. The bounds of
 * all gear together contain what each build reaches, so it is certain about a
 * `false`. A `true` can be wrong if stats that raise and lower the target always
 * come together. It is also the answer if there is no choice to make.
 */
export async function gearCanChange({
  calc: teamCalc,
  ...args
}: GearEffectArgs): Promise<boolean> {
  const { wengines, discsBySlot, setFilter4, allowRainbow } = args
  if (
    wengines.length < 2 &&
    allDiscSlotKeys.every((slot) => discsBySlot[slot].length < 2)
  )
    return true
  const calc = await calculatorForWengines(teamCalc, [
    ...new Set(wengines.map(({ key }) => key)),
  ])
  const { nodes } = buildDetachedSolverBase(
    { ...args, calc, frames: args.target, statFilters: [] },
    true // The sets are checked below.
  )
  const reads = readStats(nodes)
  if (!reads.size) return false

  const sets = setsInBuilds(args)
  const candidates = new Map<string, Candidate<string>>()
  const slots = [
    wengines.map((wengine) => {
      candidates.set(wengine.id, wengineCandidate(wengine, reads))
      return wengine.id
    }),
    ...allDiscSlotKeys.map((slot) =>
      discsBySlot[slot]
        .filter(({ setKey }) => sets.has(setKey))
        .map((disc) => {
          candidates.set(disc.id, {
            id: disc.id,
            ...discStats(disc, reads),
          } as Candidate<string>)
          return disc.id
        })
    ),
  ]
  if (slots.some((ids) => !ids.length)) return true

  // The bounds of a slot stand for its discs. Two made-up ones have the same.
  const bounds = new Map<readonly string[], Candidate<string>[]>()
  function boundsOf(ids: readonly string[]) {
    let known = bounds.get(ids)
    if (!known) {
      const ranges = computeCndRanges(ids.map((id) => candidates.get(id)!))
      known = (['min', 'max'] as const).map(
        (bound) =>
          ({
            id: bound,
            ...objMap(ranges, (range) => range[bound]),
          }) as Candidate<string>
      )
      // Many groups of sets share the same discs of a slot.
      bounds.set(ids, known)
    }
    return known
  }
  /** What the target comes to with any of these, if that is always the same. */
  function fixedValue(slots: readonly (readonly string[])[]) {
    const [target] = prune(
      nodes,
      slots.map(boundsOf),
      'q',
      [Number.NEGATIVE_INFINITY],
      Number.POSITIVE_INFINITY
    ).nodes
    return target.op === 'const' ? target.ex : undefined
  }
  const anySets = allowRainbow && !setFilter4.length
  // The rules can put a set in every build, which only shows group by group.
  const groups = anySets ? [slots] : rainbowFilter(args)
  if (!groups.length) return true
  if (fixedValue(slots) !== undefined) return false
  if (anySets) return true
  const first = fixedValue(groups[0])
  return (
    first === undefined ||
    groups.some((group) => {
      const value = fixedValue(group)
      return (
        value === undefined || Math.abs(value - first) > scoreTolerance(first)
      )
    })
  )
}
