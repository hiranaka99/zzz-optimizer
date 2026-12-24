import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/RiotSuppressorMarkVI'
import {
  allBoolConditionals,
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

const key: WengineKey = 'RiotSuppressorMarkVI'
const { phase } = own.wengine

const { charge } = allBoolConditionals(key)

const ether_dmg_ = cmpSpecialtyAndEquipped(
  key,
  charge.ifOn(subscript(phase, dm.basic_ether_dmg_))
)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Passive buffs
  registerBuff(
    'passive_crit_',
    ownBuff.combat.crit_.add(
      cmpSpecialtyAndEquipped(key, subscript(phase, dm.passive_crit_))
    ),
    showSpecialtyAndEquipped(key)
  ),

  // Conditional buffs. Listed once, and applied per damage type
  registerBuff(
    'basic_dash_ether_dmg_',
    ownBuff.combat.dmg_.ether.add(ether_dmg_),
    showSpecialtyAndEquipped(key),
    undefined,
    false
  ),
  namedEntries(
    'basic_dash_ether_dmg_',
    ...(['basic', 'dash'] as const).map((type) =>
      ownBuff.combat.dmg_.ether.addWithDmgType(type, ether_dmg_)
    )
  )
)
export default sheet
