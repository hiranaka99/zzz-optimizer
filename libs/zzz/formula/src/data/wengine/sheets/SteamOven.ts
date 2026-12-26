import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/SteamOven'
import { allNumConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'SteamOven'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { stacks } = allNumConditionals(key, true, 0, dm.max_stack)

const sheet = registerWengine(
  key,

  buff(
    'cond_impact_',
    ownBuff.combat.impact_.add(gate(prod(stacks, subscript(phase, dm.impact_))))
  )
)
export default sheet
