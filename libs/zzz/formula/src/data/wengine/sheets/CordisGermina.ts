import { cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/CordisGermina'
import {
  allNumConditionals,
  namedEntries,
  own,
  ownBuff,
  percent,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'CordisGermina'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { basic_exSpecial_used } = allNumConditionals(key, true, 0, dm.stacks)

const basic_ult_defIgn_ = gate(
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

  buff(
    'passive_crit_',
    ownBuff.combat.crit_.add(gate(percent(subscript(phase, dm.passive_crit_))))
  ),
  buff(
    'cond_electric_dmg_',
    ownBuff.combat.dmg_.electric.add(
      gate(
        percent(prod(basic_exSpecial_used, subscript(phase, dm.electric_dmg_)))
      )
    )
  ),
  // Listed once, and applied per damage type
  buff(
    'cond_basic_ult_defIgn_',
    ownBuff.combat.defIgn_.add(basic_ult_defIgn_),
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
