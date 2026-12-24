import { cmpEq, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/ChiefSidekick'
import {
  allBoolConditionals,
  allNumConditionals,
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

const key: WengineKey = 'ChiefSidekick'
const { phase } = own.wengine

const { offField } = allBoolConditionals(key)
const { fireExSpecialUsed } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Passive buffs
  registerBuff(
    'passive_impact',
    ownBuff.combat.impact.add(
      cmpSpecialtyAndEquipped(key, subscript(phase, dm.impact))
    ),
    showSpecialtyAndEquipped(key)
  ),
  // The game ignores Fire RES in `OnHitOther`, which only covers direct hits
  // (#378):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Weapon_Ability_14157.json#L44-L51
  registerBuff(
    'passive_fire_resIgn_',
    ownBuff.combat.direct_resIgn_.fire.add(
      cmpSpecialtyAndEquipped(key, percent(subscript(phase, dm.fire_resIgn_)))
    ),
    showSpecialtyAndEquipped(key)
  ),
  // Conditional buffs
  registerBuff(
    'cond_energyRegen',
    ownBuff.combat.enerRegen.add(
      cmpSpecialtyAndEquipped(
        key,
        offField.ifOn(percent(subscript(phase, dm.energyRegen)))
      )
    )
  ),
  registerBuff(
    'cond_common_dmg_',
    teamBuff.combat.common_dmg_.addOnce(
      key,
      cmpSpecialtyAndEquipped(
        key,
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
