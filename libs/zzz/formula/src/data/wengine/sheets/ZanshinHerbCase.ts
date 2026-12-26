import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/ZanshinHerbCase'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'ZanshinHerbCase'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { apply_anom_stun } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_crit_',
    ownBuff.combat.crit_.add(gate(subscript(phase, dm.crit_)))
  ),
  buff(
    'passive_electric_dmg_',
    ownBuff.combat.dmg_.electric.addWithDmgType(
      'dash',
      gate(subscript(phase, dm.electric_))
    )
  ),

  buff(
    'cond_crit_',
    ownBuff.combat.crit_.add(
      gate(apply_anom_stun.ifOn(subscript(phase, dm.anom_stun_crit_)))
    )
  )
)
export default sheet
