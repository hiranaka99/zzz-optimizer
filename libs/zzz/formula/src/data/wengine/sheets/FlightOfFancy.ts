import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/FlightOfFancy'
import { allNumConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'FlightOfFancy'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { etherDmg } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,
  buff(
    'anomBuildup_',
    ownBuff.combat.anomBuildup_.add(gate(subscript(phase, dm.anomBuildup_)))
  ),

  buff(
    'etherDmg_anomProf',
    ownBuff.combat.anomProf.add(
      gate(prod(etherDmg, subscript(phase, dm.anomProf)))
    )
  )
)
export default sheet
