import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/TheBrimstone'
import { allNumConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'TheBrimstone'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { hit_basic_dash_dodge } = allNumConditionals(key, true, 0, dm.stack)

const sheet = registerWengine(
  key,

  buff(
    'cond_atk_',
    ownBuff.combat.atk_.add(
      gate(prod(hit_basic_dash_dodge, subscript(phase, dm.atk_)))
    )
  )
)
export default sheet
