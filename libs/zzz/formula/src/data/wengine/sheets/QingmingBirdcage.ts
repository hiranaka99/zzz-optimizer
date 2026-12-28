import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/QingmingBirdcage'
import { allNumConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'QingmingBirdcage'
const { phase } = own.wengine
const { buff, dmgTypeBuff, gate } = wengineBuffs(key)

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
  dmgTypeBuff(
    'qingmingCompanionStacks_ult_exSpecial_ether_sheer_dmg_',
    ownBuff.combat.sheer_dmg_.ether,
    ['ult', 'exSpecial'],
    ult_exSpecial_ether_sheer_dmg_
  )
)
export default sheet
