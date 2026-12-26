import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/CandlelitScheme'
import { allBoolConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'CandlelitScheme'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { exSpecialUsed, enemyHpBelowHalf } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'cond_crit_',
    ownBuff.combat.crit_.add(
      gate(exSpecialUsed.ifOn(percent(subscript(phase, dm.crit_))))
    )
  ),
  buff(
    'cond_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      gate(enemyHpBelowHalf.ifOn(percent(subscript(phase, dm.dmg_))))
    )
  )
)
export default sheet
