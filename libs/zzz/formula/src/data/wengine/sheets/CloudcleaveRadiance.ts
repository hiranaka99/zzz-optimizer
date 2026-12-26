import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/CloudcleaveRadiance'
import { allBoolConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'CloudcleaveRadiance'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { activatesEtherVeil } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  // Ignores Physical RES in `OnHitOther`, see libs/zzz/docs/res-and-def-ignore.md:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Weapon_Ability_14143.json#L18-L26
  buff(
    'passive_physical_resIgn_',
    ownBuff.combat.direct_resIgn_.physical.add(
      gate(percent(subscript(phase, dm.physical_resIgn_)))
    )
  ),
  buff(
    'cond_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      gate(activatesEtherVeil.ifOn(percent(subscript(phase, dm.common_dmg_))))
    )
  ),
  buff(
    'cond_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      gate(activatesEtherVeil.ifOn(percent(subscript(phase, dm.crit_dmg_))))
    )
  )
)
export default sheet
