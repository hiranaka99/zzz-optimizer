import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/TremorTrigramVessel'
import { own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'TremorTrigramVessel'
const { phase } = own.wengine
const { dmgTypeBuff, gate } = wengineBuffs(key)

const exSpecial_ult_dmg_ = gate(
  percent(subscript(phase, dm.exSpecial_ult_dmg_))
)

const sheet = registerWengine(
  key,

  dmgTypeBuff(
    'exSpecial_ult_dmg_',
    ownBuff.combat.dmg_,
    ['exSpecial', 'ult'],
    exSpecial_ult_dmg_,
    ownBuff.combat.common_dmg_
  )
)
export default sheet
