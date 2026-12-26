import { cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/FlamemakerShaker'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'FlamemakerShaker'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { offField } = allBoolConditionals(key)
const { exSpecialAssistHits } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'enerRegen',
    ownBuff.combat.enerRegen.add(
      gate(offField.ifOn(subscript(phase, dm.enerRegen)))
    )
  ),
  buff(
    'common_dmg_',
    ownBuff.combat.common_dmg_.add(
      gate(
        prod(
          exSpecialAssistHits,
          subscript(phase, dm.common_dmg_),
          offField.ifOn(2, 1)
        )
      )
    )
  ),
  buff(
    'anomProf',
    ownBuff.combat.anomProf.add(
      gate(
        cmpGE(
          exSpecialAssistHits,
          dm.stackThreshold,
          subscript(phase, dm.anomProf)
        )
      )
    )
  )
)
export default sheet
