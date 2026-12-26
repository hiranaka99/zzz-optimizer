import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/CrimsonThirst'
import { allBoolConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'CrimsonThirst'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { exSpecialMaim } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_crit_',
    ownBuff.combat.crit_.add(gate(percent(subscript(phase, dm.crit_))))
  ),
  buff(
    'passive_electric_dmg_',
    ownBuff.combat.dmg_.electric.add(
      gate(percent(subscript(phase, dm.electric_dmg_)))
    )
  ),

  buff(
    'cond_electric_sharp_dmg_',
    ownBuff.combat.sharp_dmg_.electric.add(
      gate(
        exSpecialMaim.ifOn(percent(subscript(phase, dm.electric_sharp_dmg_)))
      )
    )
  )
)
export default sheet
