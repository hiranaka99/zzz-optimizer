import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/SerpentineSeeker'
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

const key: WengineKey = 'SerpentineSeeker'
const { phase } = own.wengine

const { energyConsumed } = allBoolConditionals(key)

const sheet = registerWengine(
  key,
  entriesForWengine(key),

  registerBuff(
    'passive_crit_',
    ownBuff.combat.crit_.add(
      cmpSpecialtyAndEquipped(key, percent(subscript(phase, dm.crit_)))
    ),
    showSpecialtyAndEquipped(key)
  ),
  // Ignores DEF on Electric hits in `OnHitOther`, see libs/zzz/docs/res-and-def-ignore.md:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Weapon_Ability_14152.json#L226-L240
  registerBuff(
    'cond_electric_defIgn_',
    ownBuff.combat.direct_defIgn_.electric.add(
      cmpSpecialtyAndEquipped(
        key,
        energyConsumed.ifOn(percent(subscript(phase, dm.electric_defIgn_)))
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
