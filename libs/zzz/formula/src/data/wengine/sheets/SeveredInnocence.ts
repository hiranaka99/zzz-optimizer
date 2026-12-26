import { cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/SeveredInnocence'
import { allNumConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'SeveredInnocence'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { basicSpecialAftershockHit } = allNumConditionals(
  key,
  true,
  0,
  dm.stacks
)

const sheet = registerWengine(
  key,

  buff(
    'passive_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(gate(subscript(phase, dm.passive_crit_dmg_)))
  ),

  buff(
    'crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      gate(prod(basicSpecialAftershockHit, subscript(phase, dm.crit_dmg_)))
    )
  ),
  buff(
    'electric_dmg_',
    ownBuff.combat.dmg_.electric.add(
      gate(
        cmpGE(
          basicSpecialAftershockHit,
          dm.stackThreshold,
          subscript(phase, dm.electric_dmg_)
        )
      )
    )
  )
)
export default sheet
