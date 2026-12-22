import { getUnitStr, toPercent } from '@genshin-optimizer/common/util'
import { type StatFilter, StatFilterTagToTag } from '@genshin-optimizer/zzz/db'
import {
  createOptimizeRequest,
  type OptimizeRunner,
} from '@genshin-optimizer/zzz/solver'

type SearchArgs = Parameters<typeof createOptimizeRequest>[0]

export type LimitCheck = {
  /** Position in the saved filters. */
  index: number
  filter: StatFilter
  /** Best value any build reaches with the other filters, but no other limit. */
  reachable: number
  blocks: boolean
}

/** The solver allows the same slack on a limit. */
const EPSILON = 1e-7

/**
 * Finds out which stat limits rule out every build, by optimizing for each
 * limited stat alone. Returns nothing if the set rules already allow no build.
 */
export async function checkStatLimits(
  runner: OptimizeRunner,
  args: Omit<SearchArgs, 'frames' | 'statFilters' | 'numOfBuilds'>,
  statFilters: StatFilter[]
): Promise<LimitCheck[] | undefined> {
  const checks: LimitCheck[] = []
  for (const [index, filter] of statFilters.entries()) {
    if (filter.disabled) continue
    const { tag, isMax, value } = filter
    const sign = isMax ? -1 : 1
    const [best] = await runner.run(
      createOptimizeRequest({
        ...args,
        frames: [{ tag: StatFilterTagToTag(tag), multiplier: sign }],
        statFilters: [],
        numOfBuilds: 1,
      }),
      () => {}
    )
    if (!best) return
    const reachable = toPercent(best.value * sign, tag.q)
    checks.push({
      index,
      filter,
      reachable,
      blocks: sign * (reachable - value) < -EPSILON,
    })
  }
  return checks
}

/** Rounds towards the limit's failing side, so 49.96% never reads as 50.0%. */
export function reachableText({ filter, reachable }: LimitCheck) {
  const unit = getUnitStr(filter.tag.q)
  const scale = unit ? 10 : 1
  const round = filter.isMax ? Math.ceil : Math.floor
  const slack = filter.isMax ? -EPSILON : EPSILON
  return `${(round((reachable + slack) * scale) / scale).toFixed(unit ? 1 : 0)}${unit}`
}
