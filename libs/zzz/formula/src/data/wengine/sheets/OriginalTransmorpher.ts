import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/OriginalTransmorpher'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'OriginalTransmorpher'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { equipperHit } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_hp_',
    ownBuff.combat.hp_.add(gate(subscript(phase, dm.passive_hp_)))
  ),

  buff(
    'impact_',
    ownBuff.combat.impact_.add(
      gate(equipperHit.ifOn(subscript(phase, dm.impact_)))
    )
  )
)
export default sheet
