import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/TusksOfFury'
import { allBoolConditionals, own, ownBuff, teamBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'TusksOfFury'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { interrupt_perfdodge } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_shield_',
    ownBuff.combat.shield_.add(gate(subscript(phase, dm.shield_)))
  ),

  buff(
    'cond_dmg_',
    teamBuff.combat.common_dmg_.addOnce(
      key,
      gate(interrupt_perfdodge.ifOn(subscript(phase, dm.dmg_)))
    )
  ),
  buff(
    'daze_',
    teamBuff.combat.dazeInc_.addOnce(
      key,
      gate(interrupt_perfdodge.ifOn(subscript(phase, dm.daze_)))
    )
  )
)
export default sheet
