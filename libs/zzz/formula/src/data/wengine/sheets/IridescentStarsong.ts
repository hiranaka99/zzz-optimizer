import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/IridescentStarsong'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
  teamBuff,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'IridescentStarsong'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { shieldGranted } = allBoolConditionals(key)
const { aftershock } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'passive_shield_',
    ownBuff.combat.shield_.add(gate(subscript(phase, dm.shield_)))
  ),

  buff(
    'cond_laceration_dmg_',
    // Only one instance of each squad buff can exist in the same squad
    teamBuff.combat.laceration_dmg_.addOnce(
      key,
      gate(shieldGranted.ifOn(subscript(phase, dm.laceration_dmg_)))
    )
  ),
  buff(
    'cond_common_dmg_',
    teamBuff.combat.common_dmg_.addOnce(
      key,
      gate(prod(aftershock, subscript(phase, dm.common_dmg_)))
    )
  )
)
export default sheet
