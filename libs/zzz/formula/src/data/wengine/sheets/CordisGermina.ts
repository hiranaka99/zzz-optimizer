import { cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/CordisGermina'
import { allNumConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'CordisGermina'
const { phase } = own.wengine
const { buff, dmgTypeBuff, gate } = wengineBuffs(key)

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
  dmgTypeBuff(
    'cond_basic_ult_defIgn_',
    ownBuff.combat.defIgn_,
    ['basic', 'ult'],
    basic_ult_defIgn_
  )
)
export default sheet
