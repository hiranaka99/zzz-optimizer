import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/Housekeeper'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'Housekeeper'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { offField } = allBoolConditionals(key)
const { exSpecialHits } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'enerRegen',
    ownBuff.combat.enerRegen.add(
      gate(offField.ifOn(subscript(phase, dm.enerRegen)))
    )
  ),
  buff(
    'physical_dmg_',
    ownBuff.combat.dmg_.physical.add(
      gate(prod(exSpecialHits, subscript(phase, dm.physical_dmg_)))
    )
  )
)
export default sheet
