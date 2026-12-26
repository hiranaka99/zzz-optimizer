import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/GrillOWisp'
import { allBoolConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'GrillOWisp'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { hpDecreased } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'fire_dmg_',
    ownBuff.combat.dmg_.fire.add(gate(percent(subscript(phase, dm.fire_dmg_))))
  ),

  buff(
    'crit_',
    ownBuff.combat.crit_.add(
      gate(hpDecreased.ifOn(percent(subscript(phase, dm.crit_))))
    )
  )
)
export default sheet
