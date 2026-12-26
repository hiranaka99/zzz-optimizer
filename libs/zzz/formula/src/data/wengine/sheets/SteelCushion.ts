import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/SteelCushion'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'SteelCushion'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { hit_behind } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_physical_dmg_',
    ownBuff.combat.dmg_.physical.add(gate(subscript(phase, dm.dmg_)))
  ),

  buff(
    'cond_dmg_',
    ownBuff.combat.common_dmg_.add(
      gate(hit_behind.ifOn(subscript(phase, dm.dmg_)))
    )
  )
)
export default sheet
