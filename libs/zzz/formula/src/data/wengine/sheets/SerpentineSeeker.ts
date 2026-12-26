import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/SerpentineSeeker'
import { allBoolConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'SerpentineSeeker'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { energyConsumed } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_crit_',
    ownBuff.combat.crit_.add(gate(percent(subscript(phase, dm.crit_))))
  ),
  // Ignores DEF on Electric hits in `OnHitOther`, see libs/zzz/docs/res-and-def-ignore.md:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Weapon_Ability_14152.json#L226-L240
  buff(
    'cond_electric_defIgn_',
    ownBuff.combat.direct_defIgn_.electric.add(
      gate(energyConsumed.ifOn(percent(subscript(phase, dm.electric_defIgn_))))
    )
  )
)
export default sheet
