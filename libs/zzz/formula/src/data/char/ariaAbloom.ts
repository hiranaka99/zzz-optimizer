import { cmpEq, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import { allAttributeAnomalyKeys } from '@genshin-optimizer/zzz/consts'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { anomalyEffectMult } from '../common/anomaly'
import { anomalyDamage } from '../common/dmg'
import { isStunned } from '../common/enemy'
import {
  customDerivedDmg,
  hitDmgMult,
  own,
  ownBuff,
  percent,
  registerBuff,
  team,
} from '../util'
import { anomalyMultipliers } from './util'

// 3.4 char_Aria_gen.json:192–216. Both third-hit events trigger one
// share of the original Anomaly. The runtime ratios are per Mastery point.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_UniqueSkill.json#L123-L135
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_UniqueSkill.json#L443-L515
const { core } = mappedStats.char.Aria
// Aria herself is eligible. Lumiflux cannot supply the active Anomaly.
const contributors = sum(
  ...allAttributeAnomalyKeys.map((attr) => team.common.count[attr])
)
const listed = cmpEq(contributors, 1, 'infer', '')
const perPoint = core.etherAbloom.map(
  (ratio, i) => ratio / core.masteryDivisor[i]
)
const share = prod(
  own.initial.anomMas,
  subscript(own.char.core, perPoint),
  sum(
    percent(1),
    isStunned.ifOn(subscript(own.char.core, core.stunnedAbloomBonus))
  )
)
const base = prod(
  hitDmgMult(prod(anomalyMultipliers.ether, share)),
  own.final.atk,
  anomalyEffectMult
)

export const ariaAbloom = [
  // Display only. The generic Abloom uses its own attacker's share.
  ...registerBuff(
    'perfectPitchAbloomShare',
    ownBuff.combat.anom_mv_mult_.ether.add(cmpEq(contributors, 1, share)),
    listed,
    false,
    false
  ),
  ...customDerivedDmg(
    'perfectPitchAbloomDmg',
    cmpEq(contributors, 1, anomalyDamage('Aria', base)),
    {
      cond: listed,
      dmgTag: {
        attribute: 'ether',
        damageType1: 'anomaly',
        damageType2: 'abloom',
      },
    }
  ),
]
