import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/HeartstringNocturne'
import {
  allNumConditionals,
  namedEntries,
  own,
  ownBuff,
  registerBuff,
} from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'HeartstringNocturne'
const { phase } = own.wengine

const { heartstring } = allNumConditionals(key, true, 0, dm.stacks)

const chain_ult_resIgn_fire_ = cmpSpecialtyAndEquipped(
  key,
  prod(heartstring, subscript(phase, dm.chain_ult_resIgn_fire_))
)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Passive buffs
  registerBuff(
    'passive_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpSpecialtyAndEquipped(key, subscript(phase, dm.passive_crit_dmg_))
    ),
    showSpecialtyAndEquipped(key)
  ),

  // Conditional buffs
  // Listed once, and applied per damage type
  registerBuff(
    'chain_ult_resIgn_fire_',
    ownBuff.combat.resIgn_.fire.add(chain_ult_resIgn_fire_),
    showSpecialtyAndEquipped(key),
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
