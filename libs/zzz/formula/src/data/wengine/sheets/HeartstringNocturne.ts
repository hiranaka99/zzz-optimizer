import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/HeartstringNocturne'
import { allNumConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'HeartstringNocturne'
const { phase } = own.wengine
const { buff, dmgTypeBuff, gate } = wengineBuffs(key)

const { heartstring } = allNumConditionals(key, true, 0, dm.stacks)

const chain_ult_resIgn_fire_ = gate(
  prod(heartstring, subscript(phase, dm.chain_ult_resIgn_fire_))
)

const sheet = registerWengine(
  key,

  buff(
    'passive_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(gate(subscript(phase, dm.passive_crit_dmg_)))
  ),

  dmgTypeBuff(
    'chain_ult_resIgn_fire_',
    ownBuff.combat.resIgn_.fire,
    ['chain', 'ult'],
    chain_ult_resIgn_fire_
  )
)
export default sheet
