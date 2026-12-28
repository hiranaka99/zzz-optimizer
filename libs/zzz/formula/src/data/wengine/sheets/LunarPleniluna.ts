import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/LunarPleniluna'
import { own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'LunarPleniluna'
const { phase } = own.wengine
const { dmgTypeBuff, gate } = wengineBuffs(key)

const dmg_ = gate(subscript(phase, dm.basic_dash_dodgeCounter_dmg_))

const sheet = registerWengine(
  key,

  // Passive buffs
  dmgTypeBuff(
    'basic_dash_dodgeCounter_dmg_',
    ownBuff.combat.dmg_,
    ['basic', 'dash', 'dodgeCounter'],
    dmg_,
    ownBuff.combat.common_dmg_
  )
)
export default sheet
