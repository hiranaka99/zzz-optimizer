import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/CannonRotor'
import { customDmg, own, ownBuff, statScaledBaseDmg } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'CannonRotor'
const { phase } = own.wengine
const { buff, gate, shown } = wengineBuffs(key)

const sheet = registerWengine(
  key,

  ...customDmg(
    'damage',
    { damageType1: 'elemental' },
    gate(statScaledBaseDmg(own.final.atk, subscript(phase, dm.dmg_scaling))),
    { cond: shown },
    ownBuff.combat.crit_.add(1)
  ),
  buff(
    'passive_atk_',
    ownBuff.combat.atk_.add(gate(subscript(phase, dm.passive_atk_)))
  )
)
export default sheet
