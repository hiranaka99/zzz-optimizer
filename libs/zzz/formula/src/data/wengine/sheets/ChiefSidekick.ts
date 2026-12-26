import { cmpEq, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/ChiefSidekick'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
  percent,
  teamBuff,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'ChiefSidekick'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { offField } = allBoolConditionals(key)
const { fireExSpecialUsed } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'passive_impact',
    ownBuff.combat.impact.add(gate(subscript(phase, dm.impact)))
  ),
  // Ignores Fire RES in `OnHitOther`, see libs/zzz/docs/res-and-def-ignore.md:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Weapon_Ability_14157.json#L44-L51
  buff(
    'passive_fire_resIgn_',
    ownBuff.combat.direct_resIgn_.fire.add(
      gate(percent(subscript(phase, dm.fire_resIgn_)))
    )
  ),
  buff(
    'cond_energyRegen',
    ownBuff.combat.enerRegen.add(
      gate(offField.ifOn(percent(subscript(phase, dm.energyRegen))))
    )
  ),
  buff(
    'cond_common_dmg_',
    teamBuff.combat.common_dmg_.addOnce(
      key,
      gate(
        cmpEq(
          own.char.attribute,
          'fire',
          prod(fireExSpecialUsed, percent(subscript(phase, dm.common_dmg_)))
        )
      )
    )
  )
)
export default sheet
