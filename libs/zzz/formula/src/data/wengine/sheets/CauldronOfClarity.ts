import { cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/CauldronOfClarity'
import { allNumConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'CauldronOfClarity'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { exSpecialActivated } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'cond_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      gate(prod(exSpecialActivated, percent(subscript(phase, dm.common_dmg_))))
    )
  ),
  buff(
    'cond_crit_',
    ownBuff.combat.crit_.add(
      gate(
        cmpGE(
          exSpecialActivated,
          dm.stackThreshold,
          percent(subscript(phase, dm.crit_))
        )
      )
    )
  )
)
export default sheet
