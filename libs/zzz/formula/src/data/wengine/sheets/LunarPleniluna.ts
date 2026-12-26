import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/LunarPleniluna'
import { namedEntries, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'LunarPleniluna'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const dmg_ = gate(subscript(phase, dm.basic_dash_dodgeCounter_dmg_))

const sheet = registerWengine(
  key,

  // Passive buffs. Listed once, and applied per damage type
  buff(
    'basic_dash_dodgeCounter_dmg_',
    ownBuff.combat.common_dmg_.add(dmg_),
    undefined,
    false
  ),
  namedEntries(
    'basic_dash_dodgeCounter_dmg_',
    ...(['basic', 'dash', 'dodgeCounter'] as const).map((type) =>
      ownBuff.combat.dmg_.addWithDmgType(type, dmg_)
    )
  )
)
export default sheet
