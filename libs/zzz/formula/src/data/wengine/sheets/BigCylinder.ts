import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/BigCylinder'
import { customDmg, own, ownBuff, statScaledBaseDmg } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'BigCylinder'
const { phase } = own.wengine
const { buff, gate, shown } = wengineBuffs(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_dmg_red_',
    ownBuff.combat.dmg_red_.add(gate(subscript(phase, dm.dmg_red_)))
  ),
  ...customDmg(
    'damage',
    { damageType1: 'elemental' },
    gate(statScaledBaseDmg(own.final.def, subscript(phase, dm.dmg_scaling))),
    { cond: shown },
    ownBuff.combat.crit_.add(1)
  )
)
export default sheet
