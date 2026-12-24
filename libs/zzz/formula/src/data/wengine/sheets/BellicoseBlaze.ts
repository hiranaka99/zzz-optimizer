import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/BellicoseBlaze'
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

const key: WengineKey = 'BellicoseBlaze'
const { phase } = own.wengine

const { fire_aftershocks } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Passive buffs
  registerBuff(
    'passive_crit_',
    ownBuff.combat.crit_.add(
      cmpSpecialtyAndEquipped(key, percent(subscript(phase, dm.passive_crit_)))
    ),
    showSpecialtyAndEquipped(key)
  ),

  // Conditional buffs
  // Fire Aftershocks trigger it, and the ignore has no hit filter. It sits in
  // `OnHitOther`, which only covers direct hits (#378):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Weapon_Ability_14130.json#L51-L63
  registerBuff(
    'cond_fire_aftershock_defIgn_',
    ownBuff.combat.direct_defIgn_.add(
      cmpSpecialtyAndEquipped(
        key,
        percent(prod(fire_aftershocks, subscript(phase, dm.defIgn_)))
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
