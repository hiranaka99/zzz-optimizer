import { subscript, sum } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/PreciousFossilizedCore'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'PreciousFossilizedCore'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { enemyHpGE50, enemyHpGE75 } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'daze_',
    ownBuff.combat.dazeInc_.add(
      gate(
        enemyHpGE50.ifOn(
          sum(
            subscript(phase, dm.daze_),
            enemyHpGE75.ifOn(subscript(phase, dm.extra_daze_))
          )
        )
      )
    )
  )
)
export default sheet
