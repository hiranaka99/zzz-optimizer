import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/DrillRigRedAxis'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'DrillRigRedAxis'
const { phase } = own.wengine
const { dmgTypeBuff, gate } = wengineBuffs(key)

const { exSpecialOrChainUsed } = allBoolConditionals(key)

const electric_dmg_ = gate(
  exSpecialOrChainUsed.ifOn(subscript(phase, dm.basic_dash_electric_dmg_))
)

const sheet = registerWengine(
  key,

  // Conditional buffs
  dmgTypeBuff(
    'basic_dash_electric_dmg_',
    ownBuff.combat.dmg_.electric,
    ['basic', 'dash'],
    electric_dmg_
  )
)
export default sheet
