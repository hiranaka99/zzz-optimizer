import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/TremorTrigramVessel'
import { namedEntries, own, ownBuff, percent, registerBuff } from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'TremorTrigramVessel'
const { phase } = own.wengine

const exSpecial_ult_dmg_ = cmpSpecialtyAndEquipped(
  key,
  percent(subscript(phase, dm.exSpecial_ult_dmg_))
)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Listed once, and applied per damage type
  registerBuff(
    'exSpecial_ult_dmg_',
    ownBuff.combat.common_dmg_.add(exSpecial_ult_dmg_),
    showSpecialtyAndEquipped(key),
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
