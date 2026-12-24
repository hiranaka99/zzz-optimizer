import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/QingmingBirdcage'
import {
  allNumConditionals,
  namedEntries,
  own,
  ownBuff,
  percent,
  registerBuff,
} from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'QingmingBirdcage'
const { phase } = own.wengine

const { qingmingCompanionStacks } = allNumConditionals(
  key,
  true,
  0,
  dm.maxStacks
)

const ult_exSpecial_ether_sheer_dmg_ = cmpSpecialtyAndEquipped(
  key,
  prod(
    qingmingCompanionStacks,
    percent(subscript(phase, dm.ult_exSpecial_sheer_ether_dmg_))
  )
)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  registerBuff(
    'crit_',
    ownBuff.combat.crit_.add(
      cmpSpecialtyAndEquipped(key, percent(subscript(phase, dm.crit_)))
    ),
    showSpecialtyAndEquipped(key)
  ),
  // Conditional buffs
  registerBuff(
    'qingmingCompanionStacks_ether_dmg_',
    ownBuff.combat.dmg_.ether.add(
      cmpSpecialtyAndEquipped(
        key,
        prod(qingmingCompanionStacks, percent(subscript(phase, dm.ether_dmg_)))
      )
    ),
    showSpecialtyAndEquipped(key)
  ),
  // Listed once, and applied per damage type
  registerBuff(
    'qingmingCompanionStacks_ult_exSpecial_ether_sheer_dmg_',
    ownBuff.combat.sheer_dmg_.ether.add(ult_exSpecial_ether_sheer_dmg_),
    showSpecialtyAndEquipped(key),
    undefined,
    false
  ),
  namedEntries(
    'qingmingCompanionStacks_ult_exSpecial_ether_sheer_dmg_',
    ...(['ult', 'exSpecial'] as const).map((type) =>
      ownBuff.combat.sheer_dmg_.ether.addWithDmgType(
        type,
        ult_exSpecial_ether_sheer_dmg_
      )
    )
  )
)
export default sheet
