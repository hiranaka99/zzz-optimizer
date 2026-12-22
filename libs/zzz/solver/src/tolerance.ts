import { toDecimal } from '@genshin-optimizer/common/util'
import type { StatFilter } from '@genshin-optimizer/zzz/db'

/** How far a build may miss a stat limit, to allow for rounding. */
export const LIMIT_TOLERANCE = 1e-7

/** The solver only knows minimums, so it negates a maximum and its stat. */
export const limitSign = ({ isMax }: Pick<StatFilter, 'isMax'>) =>
  isMax ? -1 : 1

/** The least a limited stat, times its sign, must reach in a build. */
export function limitMinimum(
  limit: Pick<StatFilter, 'value' | 'isMax' | 'tag'>
) {
  const { value, tag } = limit
  return toDecimal(value, tag.q) * limitSign(limit) - LIMIT_TOLERANCE
}
