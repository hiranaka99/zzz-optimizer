import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/HellfireGears'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'HellfireGears'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { offField } = allBoolConditionals(key)
const { exSpecialUsed } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'enerRegen',
    ownBuff.combat.enerRegen.add(
      gate(offField.ifOn(subscript(phase, dm.enerRegen)))
    )
  ),
  buff(
    'impact_',
    ownBuff.combat.impact_.add(
      gate(prod(exSpecialUsed, subscript(phase, dm.impact_)))
    )
  )
)
export default sheet
