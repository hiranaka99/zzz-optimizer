import { cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/YesterdayCalls'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
  percent,
  teamBuff,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'YesterdayCalls'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { offField } = allBoolConditionals(key)
const { physExSpecialUsed } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'cond_enerRegen',
    ownBuff.combat.enerRegen.add(
      gate(offField.ifOn(percent(subscript(phase, dm.enerRegen))))
    )
  ),
  buff(
    'cond_dazeInc_',
    ownBuff.combat.dazeInc_.add(
      gate(prod(physExSpecialUsed, percent(subscript(phase, dm.dazeInc_))))
    )
  ),
  buff(
    'cond_crit_dmg_',
    teamBuff.combat.crit_dmg_.addOnce(
      key,
      gate(
        cmpGE(
          physExSpecialUsed,
          dm.stackThreshold,
          percent(subscript(phase, dm.crit_dmg_))
        )
      )
    )
  )
)
export default sheet
