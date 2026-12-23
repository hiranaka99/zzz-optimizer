import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/RoaringFurnace'
import {
  allNumConditionals,
  namedEntries,
  own,
  ownBuff,
  percent,
  registerBuff,
  teamBuff,
} from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'RoaringFurnace'
const { phase } = own.wengine

const { chainOrUlt } = allNumConditionals(key, true, 0, dm.maxStacks)

const exSpecial_chain_ult_dazeInc_ = cmpSpecialtyAndEquipped(
  key,
  percent(subscript(phase, dm.exSpecial_chain_ult_dazeInc_))
)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Passive buffs
  // Listed once, and applied per damage type
  registerBuff(
    'exSpecial_chain_ult_dazeInc_',
    ownBuff.combat.dazeInc_.add(exSpecial_chain_ult_dazeInc_),
    showSpecialtyAndEquipped(key),
    undefined,
    false
  ),
  namedEntries(
    'exSpecial_chain_ult_dazeInc_',
    ...(['exSpecial', 'chain', 'ult'] as const).map((type) =>
      ownBuff.combat.dazeInc_.addWithDmgType(type, exSpecial_chain_ult_dazeInc_)
    )
  ),

  // Conditional buffs
  registerBuff(
    'team_chainOrUlt_fire_dmg_',
    teamBuff.combat.dmg_.fire.addOnce(
      key,
      cmpSpecialtyAndEquipped(
        key,
        prod(chainOrUlt, percent(subscript(phase, dm.fire_dmg_)))
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
