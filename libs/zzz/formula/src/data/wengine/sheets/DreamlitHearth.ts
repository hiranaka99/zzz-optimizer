import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/DreamlitHearth'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  teamBuff,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'DreamlitHearth'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { etherVeilActive } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'enerRegen',
    ownBuff.combat.enerRegen.add(gate(percent(subscript(phase, dm.enerRegen))))
  ),

  buff(
    'common_dmg_',
    teamBuff.combat.common_dmg_.addOnce(
      key,
      gate(etherVeilActive.ifOn(percent(subscript(phase, dm.common_dmg_))))
    )
  ),
  buff(
    'hp_',
    teamBuff.combat.hp_.addOnce(
      key,
      gate(etherVeilActive.ifOn(percent(subscript(phase, dm.hp_))))
    )
  )
)
export default sheet
