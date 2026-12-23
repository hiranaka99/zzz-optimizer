import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/DrillRigRedAxis'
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

const key: WengineKey = 'DrillRigRedAxis'
const { phase } = own.wengine

const { exSpecialOrChainUsed } = allBoolConditionals(key)

const electric_dmg_ = cmpSpecialtyAndEquipped(
  key,
  exSpecialOrChainUsed.ifOn(subscript(phase, dm.basic_dash_electric_dmg_))
)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Conditional buffs. Listed once, and applied per damage type
  registerBuff(
    'basic_dash_electric_dmg_',
    ownBuff.combat.dmg_.electric.add(electric_dmg_),
    showSpecialtyAndEquipped(key),
    undefined,
    false
  ),
  namedEntries(
    'basic_dash_electric_dmg_',
    ...(['basic', 'dash'] as const).map((type) =>
      ownBuff.combat.dmg_.electric.addWithDmgType(type, electric_dmg_)
    )
  )
)
export default sheet
