import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/FusionCompiler'
import { allNumConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'FusionCompiler'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { specialUsed } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'passive_atk_',
    ownBuff.combat.atk_.add(gate(subscript(phase, dm.passive_atk_)))
  ),

  buff(
    'anomProf',
    ownBuff.combat.anomProf.add(
      gate(prod(specialUsed, subscript(phase, dm.anomProf)))
    )
  )
)
export default sheet
