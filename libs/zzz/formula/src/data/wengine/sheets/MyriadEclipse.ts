import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/MyriadEclipse'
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

const key: WengineKey = 'MyriadEclipse'
const { phase } = own.wengine

const { deathSentence } = allBoolConditionals(key)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),
  registerBuff(
    'crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpSpecialtyAndEquipped(key, subscript(phase, dm.crit_dmg_))
    ),
    showSpecialtyAndEquipped(key)
  ),

  // Conditional buffs
  // The game ignores DEF in `OnHitOther`, which only covers direct hits
  // (#378):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/JsonBytes/NewAbility/WeaponAbility/Weapon_Ability_14129.json#L71-L78
  registerBuff(
    'deathSentence_defIgn_',
    ownBuff.combat.direct_defIgn_.add(
      cmpSpecialtyAndEquipped(
        key,
        deathSentence.ifOn(percent(subscript(phase, dm.defIgn_)))
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
