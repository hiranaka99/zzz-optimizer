import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/BlazingLaurel'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
  teamBuff,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'BlazingLaurel'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { quickOrPerfectAssistUsed } = allBoolConditionals(key)
const { wilt } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'impact_',
    ownBuff.combat.impact_.add(
      gate(quickOrPerfectAssistUsed.ifOn(subscript(phase, dm.impact_)))
    )
  ),
  buff(
    'crit_dmg_ice_',
    teamBuff.combat.crit_dmg_.ice.addOnce(
      key,
      gate(prod(wilt, subscript(phase, dm.crit_dmg_ice_fire_)))
    )
  ),
  buff(
    'crit_dmg_fire_',
    teamBuff.combat.crit_dmg_.fire.addOnce(
      key,
      gate(prod(wilt, subscript(phase, dm.crit_dmg_ice_fire_)))
    )
  )
)
export default sheet
