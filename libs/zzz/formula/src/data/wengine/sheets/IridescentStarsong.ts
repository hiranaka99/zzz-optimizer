import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
  registerBuff,
  teamBuff,
} from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'IridescentStarsong'
const dm = mappedStats.wengine[key]
const { phase } = own.wengine

const { shieldGranted } = allBoolConditionals(key)
const { aftershock } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Passive buffs
  registerBuff(
    'passive_shield_',
    ownBuff.combat.shield_.add(
      cmpSpecialtyAndEquipped(key, subscript(phase, dm.shield_))
    ),
    showSpecialtyAndEquipped(key)
  ),

  // Conditional buffs
  registerBuff(
    'cond_laceration_dmg_',
    teamBuff.combat.laceration_dmg_.add(
      cmpSpecialtyAndEquipped(
        key,
        shieldGranted.ifOn(subscript(phase, dm.laceration_dmg_))
      )
    ),
    showSpecialtyAndEquipped(key)
  ),
  registerBuff(
    'cond_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      cmpSpecialtyAndEquipped(key, prod(aftershock, subscript(phase, dm.dmg_)))
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
