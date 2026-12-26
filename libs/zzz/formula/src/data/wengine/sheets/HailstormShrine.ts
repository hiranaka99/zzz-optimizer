import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/HailstormShrine'
import { allNumConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'HailstormShrine'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { exSpecialOrAnomaly } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'passive_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(gate(subscript(phase, dm.passive_crit_dmg_)))
  ),

  buff(
    'ice_dmg_',
    ownBuff.combat.dmg_.ice.add(
      gate(prod(exSpecialOrAnomaly, subscript(phase, dm.ice_dmg_)))
    )
  )
)
export default sheet
