import { getUnitStr } from '@genshin-optimizer/common/util'
import { LIMIT_TOLERANCE, type LimitCheck } from '@genshin-optimizer/zzz/solver'

/** Rounds towards the limit's failing side, so 49.96% never reads as 50.0%. */
export function reachableText({ filter, reachable }: LimitCheck) {
  const unit = getUnitStr(filter.tag.q)
  const scale = unit ? 10 : 1
  const round = filter.isMax ? Math.ceil : Math.floor
  const slack = filter.isMax ? -LIMIT_TOLERANCE : LIMIT_TOLERANCE
  return `${(round((reachable + slack) * scale) / scale).toFixed(unit ? 1 : 0)}${unit}`
}
