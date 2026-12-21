import { cmpEq, cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/FrostfallSickle'
import {
  allNumConditionals,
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

const key: WengineKey = 'FrostfallSickle'
const { phase } = own.wengine

const { specialUsed } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Conditional buffs
  registerBuff(
    'cond_ice_dmg_',
    ownBuff.combat.common_dmg_.ice.add(
      cmpSpecialtyAndEquipped(
        key,
        cmpEq(
          own.char.attribute,
          'ice',
          prod(specialUsed, percent(subscript(phase, dm.ice_dmg_)))
        )
      )
    ),
    showSpecialtyAndEquipped(key)
  ),
  // Applied when Abloom DMG is dealt, as `Actor_BuffDamageRatio`, while the Ice
  // DMG above is an ordinary DMG Bonus (`Actor_AddedDamageRatio_Ice`):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Weapon_Ability_14154.json#L96-L117
  // This W-Engine has not been captured in game. That the bonus is a separate
  // multiplier is inferred from Joyau Dore, which uses the same property:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Weapon_Ability_14156.json#L128
  // A 3.4 capture of Joyau Dore is consistent with a separate multiplier:
  // https://github.com/hiranaka99/zzz-optimizer/issues/272#issuecomment-7891334213
  registerBuff(
    'cond_abloom_buff_',
    ownBuff.combat.buff_.addWithDmgType(
      'abloom',
      cmpSpecialtyAndEquipped(
        key,
        cmpEq(
          own.char.attribute,
          'ice',
          cmpGE(
            specialUsed,
            dm.stack_threshold,
            percent(subscript(phase, dm.abloom_dmg_))
          )
        )
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
