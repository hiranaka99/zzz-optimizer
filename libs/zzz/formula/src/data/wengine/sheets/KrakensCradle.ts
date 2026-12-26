import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/KrakensCradle'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
  percent,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'KrakensCradle'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { hpBelow50 } = allBoolConditionals(key)
const { hpDecreased } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'ice_sheer_dmg_',
    ownBuff.combat.sheer_dmg_.ice.add(
      gate(prod(hpDecreased, percent(subscript(phase, dm.ice_sheer_dmg_))))
    )
  ),
  buff(
    'crit_',
    ownBuff.combat.crit_.add(
      gate(hpBelow50.ifOn(percent(subscript(phase, dm.crit_))))
    )
  )
)
export default sheet
