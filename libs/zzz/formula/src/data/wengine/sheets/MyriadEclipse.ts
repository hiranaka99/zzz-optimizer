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
  entriesForWengine(key),
  registerBuff(
    'crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpSpecialtyAndEquipped(key, subscript(phase, dm.crit_dmg_))
    ),
    showSpecialtyAndEquipped(key)
  ),

  // Ignores DEF in `OnHitOther`, see libs/zzz/docs/res-and-def-ignore.md:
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
