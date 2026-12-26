import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/ElectroLipGloss'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'ElectroLipGloss'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { anomalyOnEnemy } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'atk_',
    ownBuff.combat.atk_.add(
      gate(anomalyOnEnemy.ifOn(subscript(phase, dm.atk_)))
    )
  ),
  buff(
    'common_dmg_',
    ownBuff.combat.common_dmg_.add(
      gate(anomalyOnEnemy.ifOn(subscript(phase, dm.common_dmg_)))
    )
  )
)
export default sheet
