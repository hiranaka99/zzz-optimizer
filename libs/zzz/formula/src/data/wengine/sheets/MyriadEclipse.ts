import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/MyriadEclipse'
import { allBoolConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'MyriadEclipse'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { deathSentence } = allBoolConditionals(key)

const sheet = registerWengine(
  key,
  buff(
    'crit_dmg_',
    ownBuff.combat.crit_dmg_.add(gate(subscript(phase, dm.crit_dmg_)))
  ),

  // Ignores DEF in `OnHitOther`, see libs/zzz/docs/res-and-def-ignore.md:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/JsonBytes/NewAbility/WeaponAbility/Weapon_Ability_14129.json#L71-L78
  buff(
    'deathSentence_defIgn_',
    ownBuff.combat.direct_defIgn_.add(
      gate(deathSentence.ifOn(percent(subscript(phase, dm.defIgn_))))
    )
  )
)
export default sheet
