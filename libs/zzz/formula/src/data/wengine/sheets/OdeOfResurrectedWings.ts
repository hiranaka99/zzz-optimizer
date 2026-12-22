import { cmpEq, subscript, tagVal } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/OdeOfResurrectedWings'
import {
  allBoolConditionals,
  allListConditionals,
  own,
  ownBuff,
  percent,
  registerBuff,
  teamBuff,
} from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'OdeOfResurrectedWings'
const { phase } = own.wengine

const { refringeTriggered } = allBoolConditionals(key)
// 3.4 wengine_OdeOfResurrectedWings_gen.json:16–20. Both effects last
// 30s. The stored squad bonus can predate the current Refringe window.
// CNPRODWin3.4.0 runtime rows 81415801–81415805 match the phase values:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L45337-L45431
const { luminizeBuildup } = allListConditionals(key, ['inactive', 'active'])
const squadBonus = percent(subscript(phase, dm.common_dmg_))
const currentBonus = refringeTriggered.ifOn(squadBonus)
const buildupBonus = cmpEq(
  luminizeBuildup.value,
  0,
  currentBonus,
  cmpEq(luminizeBuildup.value, 2, squadBonus)
)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Passive buffs
  registerBuff(
    'passive_anomProf',
    ownBuff.combat.anomProf.add(
      cmpSpecialtyAndEquipped(key, subscript(phase, dm.anomProf))
    ),
    showSpecialtyAndEquipped(key)
  ),

  // Conditional buffs
  // Needs an `AbnormalDamage` hit, so it covers Attribute Anomaly but not
  // Disorder, which the game lists separately and gives its own hit kind,
  // `DisorderDamage`:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Weapon_Ability_14158.json#L43-L63
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_MathSkill.json#L73-L87
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/ActivityBattleAbility_SwitchTeamBattleActivity_Buff_S2_1_Lv3.json#L27-L33
  // Abloom is covered too: it deals Attribute Anomaly DMG (3.4
  // tooltips_gen.json:385–388) and reuses the original Anomaly's damage:
  // https://github.com/hiranaka99/zzz-optimizer/issues/272#issuecomment-7891257035
  // Not fully settled: the filter's group list does name Disorder. This has no
  // effect today, because only Remielle can trigger Refringe (3.4
  // char_Remielle_gen.json:225) and Remielle deals no Disorder DMG.
  registerBuff(
    'cond_anomaly_buff_',
    ownBuff.combat.buff_.addWithDmgType(
      'anomaly',
      cmpSpecialtyAndEquipped(
        key,
        refringeTriggered.ifOn(percent(subscript(phase, dm.anomaly_buff_)))
      )
    ),
    showSpecialtyAndEquipped(key)
  ),
  registerBuff(
    'cond_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      cmpSpecialtyAndEquipped(
        key,
        cmpEq(tagVal('buildup'), 'luminize', buildupBonus, currentBonus)
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
