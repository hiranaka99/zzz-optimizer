import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/DeepSeaVisitor'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'DeepSeaVisitor'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { basicHit, iceDashAtkHit } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_ice_dmg_',
    ownBuff.combat.dmg_.ice.add(gate(subscript(phase, dm.passive_ice_dmg_)))
  ),

  buff(
    'crit_',
    ownBuff.combat.crit_.add(gate(basicHit.ifOn(subscript(phase, dm.crit_))))
  ),
  buff(
    'extra_crit_',
    ownBuff.combat.crit_.add(
      gate(iceDashAtkHit.ifOn(subscript(phase, dm.extra_crit_)))
    )
  )
)
export default sheet
