import {
  cmpEq,
  cmpGT,
  cmpNE,
  constant,
  dynTag,
  lookup,
  prod,
  type StrNode,
  subscript,
  tag,
} from '@genshin-optimizer/pando/engine'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/char/Velina'
import {
  anomalyEffectMult,
  ifWindswept,
  missingPromeiaConversion,
} from '../common/anomaly'
import { anomalyDamage } from '../common/dmg'
import { vortexChoices, windContributorId } from '../common/vortexAttribution'
import {
  allListConditionals,
  customDerivedDmg,
  hitDmgMult,
  own,
  ownBuff,
  percent,
  registerBuff,
} from '../util'
import { anomalyMultipliers } from './util'
import { ifTeaParty, teaPartyAnomalyBonus } from './velinaTeaParty'

const events = ['condensed', 'sweeping', 'ultimate']
const { windAbloom } = allListConditionals('Velina', events)
// Match the saved game ID to a Wind agent still in the squad.
const src = vortexChoices(allCharacterKeys).owners.reduce<StrNode>(
  (other, { key, id }) => cmpEq(windContributorId, id, key, other),
  constant('')
)
const present = cmpNE(src, '', dynTag(own.common.count.wind, { src }))

// OverrideFinalDamageRatio replaces the Windswept multiplier on this hit.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_UniqueSkill.json#L540-L687
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_MathSkill.json
const multiplier = cmpGT(
  present,
  0,
  ifWindswept(
    lookup(
      subscript(windAbloom.value, ['', ...events]),
      {
        condensed: subscript(own.char.core, dm.core.condensedAbloom),
        // At natural expiry, untinted Sweeping Cyclone only triggers Abloom
        // on Windswept. WindRegion _02 adds no direct hit after the last tick.
        // https://github.com/hiranaka99/zzz-optimizer/issues/278#issuecomment-7871458808
        // https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Velina_UniqueSkill.json#L654-L683
        sweeping: subscript(own.char.core, dm.core.sweepingAbloom),
        ultimate: ifTeaParty(percent(dm.ability.ultimateAbloom)),
      },
      0
    )
  )
)

// Promeia's missing squad bonus affects damage, not the event's fixed multiplier.
const supportedMultiplier = cmpEq(missingPromeiaConversion, 0, multiplier)
// Keep the stored agent's ATK, AP, level, DMG bonuses and PEN together.
// Velina resolves the hit with her own Anomaly modifiers, including Tea Party.
// 3.4 captures (#272) confirm this. In Run B, Roxy alone built and triggered
// Windswept, and Velina's Sweeping Abloom matched Roxy's ATK, AP and PEN Ratio
// with Velina's Tea Party and Joyau Dore bonuses, not Velina's stats. Both runs
// shows the hit reuses the Windswept's damage base: Roxy's AP at buildup, before
// Joyau Dore's squad AP at two stacks. Not modelled: this sheet reads the
// contributor's current AP, so that squad AP raises both hits. Unmeasured:
// mixed contributor weights, unequal levels, and Condensed or Ultimate
// triggers on another agent's Windswept.
// https://github.com/hiranaka99/zzz-optimizer/issues/272#issuecomment-7891257035
// https://github.com/hiranaka99/zzz-optimizer/issues/272#issuecomment-7891334213
const base = prod(
  hitDmgMult(tag(multiplier, { src: 'Velina' })),
  own.final.atk,
  anomalyEffectMult
)
export const velinaAbloom = [
  // Both fields are display-only. Other attacks still use their own Abloom share.
  // Wind_System: https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffTemplateTb.json#L40-L334
  ...registerBuff(
    'windAbloomMultiplier',
    ownBuff.combat.anom_mv_mult_.wind.add(multiplier),
    cmpGT(multiplier, 0, 'infer', ''),
    false,
    false
  ),
  ...registerBuff(
    'windAbloomShare',
    ownBuff.combat.anom_mv_mult_.wind.add(
      prod(multiplier, 1 / anomalyMultipliers.wind)
    ),
    cmpGT(multiplier, 0, 'infer', ''),
    false,
    false
  ),
  ownBuff.combat.buff_.name('windAbloomDmg').add(teaPartyAnomalyBonus),
  ...customDerivedDmg(
    'windAbloomDmg',
    cmpGT(
      supportedMultiplier,
      0,
      dynTag(anomalyDamage('Velina', base), { src })
    ),
    {
      cond: cmpGT(supportedMultiplier, 0, 'infer', ''),
      dmgTag: {
        attribute: 'wind',
        damageType1: 'anomaly',
        damageType2: 'abloom',
      },
    }
  ),
]
