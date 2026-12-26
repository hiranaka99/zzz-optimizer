import { cmpEq, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/AngelInTheShell'
import {
  allBoolConditionals,
  namedEntries,
  own,
  ownBuff,
  percent,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'AngelInTheShell'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { onFieldOrSpecialUsed, enemyAnomaly } = allBoolConditionals(key)

const anomaly_disorder_dmg_ = gate(
  onFieldOrSpecialUsed.ifOn(
    cmpEq(
      own.char.attribute,
      'ether',
      percent(subscript(phase, dm.anomaly_dmg_))
    )
  )
)

const sheet = registerWengine(
  key,

  buff(
    'passive_anomProf',
    ownBuff.combat.anomProf.add(gate(percent(subscript(phase, dm.anomProf))))
  ),
  buff(
    'cond_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      gate(
        onFieldOrSpecialUsed.ifOn(
          cmpEq(
            own.char.attribute,
            'ether',
            enemyAnomaly.ifOn(percent(subscript(phase, dm.common_dmg_)))
          )
        )
      )
    )
  ),
  // Listed once, and applied per damage type
  buff(
    'cond_anomaly_disorder_dmg_',
    ownBuff.combat.buff_.add(anomaly_disorder_dmg_),
    undefined,
    false
  ),
  namedEntries(
    'cond_anomaly_disorder_dmg_',
    ...(['anomaly', 'disorder'] as const).map((type) =>
      ownBuff.combat.buff_.addWithDmgType(type, anomaly_disorder_dmg_)
    )
  )
)
export default sheet
