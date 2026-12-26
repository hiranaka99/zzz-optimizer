import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/TremorTrigramVessel'
import { namedEntries, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'TremorTrigramVessel'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const exSpecial_ult_dmg_ = gate(
  percent(subscript(phase, dm.exSpecial_ult_dmg_))
)

const sheet = registerWengine(
  key,

  // Listed once, and applied per damage type
  buff(
    'exSpecial_ult_dmg_',
    ownBuff.combat.common_dmg_.add(exSpecial_ult_dmg_),
    undefined,
    false
  ),
  namedEntries(
    'exSpecial_ult_dmg_',
    ...(['exSpecial', 'ult'] as const).map((type) =>
      ownBuff.combat.dmg_.addWithDmgType(type, exSpecial_ult_dmg_)
    )
  )
)
export default sheet
