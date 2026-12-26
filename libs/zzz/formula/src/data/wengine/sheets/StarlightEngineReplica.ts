import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/StarlightEngineReplica'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'StarlightEngineReplica'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { hit_away } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'cond_dmg_',
    ownBuff.combat.dmg_.physical.add(
      gate(hit_away.ifOn(subscript(phase, dm.physical_dmg_)))
    )
  )
)
export default sheet
