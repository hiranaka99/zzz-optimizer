import { subscript, sum } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/MarcatoDesire'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'MarcatoDesire'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { exSpecialOrChainHitsEnemy, attributeAnomalyInflicted } =
  allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'atk_',
    ownBuff.combat.atk_.add(
      gate(
        exSpecialOrChainHitsEnemy.ifOn(
          sum(
            subscript(phase, dm.atk_),
            attributeAnomalyInflicted.ifOn(subscript(phase, dm.extra_atk_))
          )
        )
      )
    )
  )
)
export default sheet
