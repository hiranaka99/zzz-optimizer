import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/TheSimmeringPot'
import { allBoolConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'TheSimmeringPot'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { assistFollowUp } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'cond_dazeInc_',
    ownBuff.combat.dazeInc_.add(
      gate(assistFollowUp.ifOn(percent(subscript(phase, dm.dazeInc_))))
    )
  ),
  buff(
    'cond_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      gate(assistFollowUp.ifOn(percent(subscript(phase, dm.common_dmg_))))
    )
  )
)
export default sheet
