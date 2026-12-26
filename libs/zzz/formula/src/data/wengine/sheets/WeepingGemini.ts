import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/WeepingGemini'
import { allNumConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'WeepingGemini'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { anomaly_stack } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'anomProf',
    ownBuff.combat.anomProf.add(
      gate(prod(anomaly_stack, subscript(phase, dm.anomProf)))
    )
  )
)
export default sheet
