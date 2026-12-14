import { cmpEq, subscript, tagVal } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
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
const dm = mappedStats.wengine[key]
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
