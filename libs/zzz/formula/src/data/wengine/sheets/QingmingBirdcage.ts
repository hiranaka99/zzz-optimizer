import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/QingmingBirdcage'
import {
  allNumConditionals,
  namedEntries,
  own,
  ownBuff,
  percent,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'QingmingBirdcage'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { qingmingCompanionStacks } = allNumConditionals(
  key,
  true,
  0,
  dm.maxStacks
)

const ult_exSpecial_ether_sheer_dmg_ = gate(
  prod(
    qingmingCompanionStacks,
    percent(subscript(phase, dm.ult_exSpecial_sheer_ether_dmg_))
  )
)

const sheet = registerWengine(
  key,

  buff(
    'crit_',
    ownBuff.combat.crit_.add(gate(percent(subscript(phase, dm.crit_))))
  ),
  buff(
    'qingmingCompanionStacks_ether_dmg_',
    ownBuff.combat.dmg_.ether.add(
      gate(
        prod(qingmingCompanionStacks, percent(subscript(phase, dm.ether_dmg_)))
      )
    )
  ),
  // Listed once, and applied per damage type
  buff(
    'qingmingCompanionStacks_ult_exSpecial_ether_sheer_dmg_',
    ownBuff.combat.sheer_dmg_.ether.add(ult_exSpecial_ether_sheer_dmg_),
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
