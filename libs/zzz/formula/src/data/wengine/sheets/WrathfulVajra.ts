import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/WrathfulVajra'
import { allNumConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'WrathfulVajra'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { exSpecialAssistLaunched } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'passive_crit_',
    ownBuff.combat.crit_.add(gate(subscript(phase, dm.crit_)))
  ),
  buff(
    'cond_fire_sheer_dmg_',
    ownBuff.combat.sheer_dmg_.fire.add(
      gate(
        prod(
          exSpecialAssistLaunched,
          percent(subscript(phase, dm.fire_sheer_dmg_))
        )
      )
    )
  )
)
export default sheet
