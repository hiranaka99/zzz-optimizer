import { cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/IceJadeTeapot'
import { allNumConditionals, own, ownBuff, teamBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'IceJadeTeapot'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { teariffic } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'impact_',
    ownBuff.combat.impact_.add(
      gate(prod(teariffic, subscript(phase, dm.impact_)))
    )
  ),
  buff(
    'common_dmg_',
    teamBuff.combat.common_dmg_.addOnce(
      key,
      gate(
        cmpGE(teariffic, dm.stackThreshold, subscript(phase, dm.common_dmg_))
      )
    )
  )
)
export default sheet
