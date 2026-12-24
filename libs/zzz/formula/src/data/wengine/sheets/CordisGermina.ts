import { cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/CordisGermina'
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

const key: WengineKey = 'CordisGermina'
const { phase } = own.wengine

const { basic_exSpecial_used } = allNumConditionals(key, true, 0, dm.stacks)

const basic_ult_defIgn_ = cmpSpecialtyAndEquipped(
  key,
  percent(
    cmpGE(
      basic_exSpecial_used,
      dm.stack_threshold,
      subscript(phase, dm.basic_ult_defIgn_)
    )
  )
)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Passive buffs
  registerBuff(
    'passive_crit_',
    ownBuff.combat.crit_.add(
      cmpSpecialtyAndEquipped(key, percent(subscript(phase, dm.passive_crit_)))
    ),
    showSpecialtyAndEquipped(key)
  ),
  // Conditional buffs
  registerBuff(
    'cond_electric_dmg_',
    ownBuff.combat.dmg_.electric.add(
      cmpSpecialtyAndEquipped(
        key,
        percent(prod(basic_exSpecial_used, subscript(phase, dm.electric_dmg_)))
      )
    ),
    showSpecialtyAndEquipped(key)
  ),
  // Listed once, and applied per damage type
  registerBuff(
    'cond_basic_ult_defIgn_',
    ownBuff.combat.defIgn_.add(basic_ult_defIgn_),
    showSpecialtyAndEquipped(key),
    undefined,
    false
  ),
  namedEntries(
    'cond_basic_ult_defIgn_',
    ...(['basic', 'ult'] as const).map((type) =>
      ownBuff.combat.defIgn_.addWithDmgType(type, basic_ult_defIgn_)
    )
  )
)
export default sheet
