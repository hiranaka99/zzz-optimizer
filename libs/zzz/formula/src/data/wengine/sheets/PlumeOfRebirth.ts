import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/PlumeOfRebirth'
import { allBoolConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'PlumeOfRebirth'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { anomalyCrit } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_anomProf',
    ownBuff.combat.anomProf.add(gate(subscript(phase, dm.anomProf)))
  ),
  buff(
    'cond_fire_dmg_',
    ownBuff.combat.dmg_.fire.add(
      gate(anomalyCrit.ifOn(percent(subscript(phase, dm.fire_dmg_))))
    )
  )
)
export default sheet
