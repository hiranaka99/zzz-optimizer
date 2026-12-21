import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/IncarceratingGrip'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  registerBuff,
} from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'IncarceratingGrip'
const { phase } = own.wengine

const { basicHits } = allBoolConditionals(key)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Passive buffs
  registerBuff(
    'passive_crit_',
    ownBuff.combat.crit_.add(
      cmpSpecialtyAndEquipped(key, percent(subscript(phase, dm.crit_)))
    ),
    showSpecialtyAndEquipped(key)
  ),
  // Conditional buffs
  registerBuff(
    'cond_atk_',
    ownBuff.combat.atk_.add(
      cmpSpecialtyAndEquipped(
        key,
        basicHits.ifOn(percent(subscript(phase, dm.atk_)))
      )
    ),
    showSpecialtyAndEquipped(key)
  ),
  // The game ignores Wind RES in `OnHitOther`, which only covers direct hits
  // (#378):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Weapon_Ability_14163.json#L57-L64
  registerBuff(
    'cond_wind_resIgn_',
    ownBuff.combat.direct_resIgn_.wind.add(
      cmpSpecialtyAndEquipped(
        key,
        basicHits.ifOn(percent(subscript(phase, dm.wind_resIgn_)))
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
