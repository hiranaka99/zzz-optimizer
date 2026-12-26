import { cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/NeonFantasies'
import { allNumConditionals, own, ownBuff, percent, teamBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'NeonFantasies'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { ether_exSpecial_basic } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'passive_anomProf',
    ownBuff.combat.anomProf.add(gate(subscript(phase, dm.anomProf)))
  ),
  buff(
    'cond_common_dmg_',
    teamBuff.combat.common_dmg_.addOnce(
      key,
      gate(
        prod(ether_exSpecial_basic, percent(subscript(phase, dm.common_dmg_)))
      )
    )
  ),
  buff(
    'cond_anomProf',
    ownBuff.combat.anomProf.add(
      gate(
        cmpGE(
          ether_exSpecial_basic,
          dm.stackThreshold,
          subscript(phase, dm.cond_anomProf)
        )
      )
    )
  )
)
export default sheet
