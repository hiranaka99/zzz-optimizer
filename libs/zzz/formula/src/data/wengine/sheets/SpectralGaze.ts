import {
  cmpGE,
  constant,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/SpectralGaze'
import {
  allBoolConditionals,
  allNumConditionals,
  enemyDebuff,
  own,
  ownBuff,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'SpectralGaze'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { hit_aftershock_electric } = allBoolConditionals(key)
const { spiritLock } = allNumConditionals(key, true, 0, dm.max_stack)

const sheet = registerWengine(
  key,

  buff(
    'cond_defRed_',
    enemyDebuff.common.defRed_.addOnce(
      key,
      gate(hit_aftershock_electric.ifOn(subscript(phase, dm.defRed_)))
    )
  ),
  buff(
    'cond_impact_',
    ownBuff.combat.impact_.add(
      gate(
        sum(
          prod(spiritLock, subscript(phase, dm.impact_)),
          cmpGE(
            spiritLock,
            constant(dm.max_stack),
            subscript(phase, dm.add_impact_)
          )
        )
      )
    )
  )
)
export default sheet
