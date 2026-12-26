import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/HeartstringNocturne'
import { allNumConditionals, namedEntries, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'HeartstringNocturne'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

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

  // Listed once, and applied per damage type
  buff(
    'chain_ult_resIgn_fire_',
    ownBuff.combat.resIgn_.fire.add(chain_ult_resIgn_fire_),
    undefined,
    false
  ),
  namedEntries(
    'chain_ult_resIgn_fire_',
    ...(['chain', 'ult'] as const).map((type) =>
      ownBuff.combat.resIgn_.fire.addWithDmgType(type, chain_ult_resIgn_fire_)
    )
  )
)
export default sheet
