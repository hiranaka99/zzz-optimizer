import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/RoaringRide'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'RoaringRide'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { atk_, anomProf, anomBuildup_ } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'atk_',
    ownBuff.combat.atk_.add(gate(atk_.ifOn(subscript(phase, dm.atk_))))
  ),
  buff(
    'anomProf',
    ownBuff.combat.anomProf.add(
      gate(anomProf.ifOn(subscript(phase, dm.anomProf)))
    )
  ),
  buff(
    'anomBuildup_',
    ownBuff.combat.anomBuildup_.add(
      gate(anomBuildup_.ifOn(subscript(phase, dm.anomBuildup_)))
    )
  )
)
export default sheet
