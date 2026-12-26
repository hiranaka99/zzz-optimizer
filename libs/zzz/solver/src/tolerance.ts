import { toDecimal } from '@genshin-optimizer/common/util'
import type { StatFilter } from '@genshin-optimizer/zzz/db'

/** How far a build may miss a stat limit, to allow for rounding. */
export const LIMIT_TOLERANCE = 1e-7

/**
 * How much less than `score` still counts as the same score.
 *
 * The worker, its compiled loops and the calculator add up the same formula in
 * another order. In tests that changes a score by less than 1e-15 of it, while one
 * substat roll that counts changes it by around 1e-3.
 */
export const scoreTolerance = (score: number) =>
  // Around zero, terms that cancel out leave an error that isn't relative.
  1e-12 * Math.max(1, Math.abs(score))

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
