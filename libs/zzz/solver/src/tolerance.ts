import { toDecimal } from '@genshin-optimizer/common/util'
import type { StatFilter } from '@genshin-optimizer/zzz/db'

/** How far a build may miss a stat limit, to allow for rounding. */
export const LIMIT_TOLERANCE = 1e-7

/**
 * How much less than `score` still counts as the same score.
 *
 * The worker, its compiled loops and the calculator add up the same formula in
 * another order, and so do two builds that have the same stats from other discs.
 * Each of a few hundred operations can round off about 1e-16 of a number of any
 * size, so the tolerance is a part of the score. In tests they differ by less
 * than 1e-15, a thousandth of this. A real difference is far larger: one substat
 * roll that counts changes a hit by around 1e-3 of it. So a build that really
 * deals less, even by little, never counts as equal.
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
