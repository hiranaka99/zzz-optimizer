import { cmpEq, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/AngelInTheShell'
import {
  allBoolConditionals,
  namedEntries,
  own,
  ownBuff,
  percent,
  registerBuff,
} from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'AngelInTheShell'
const { phase } = own.wengine

const { onFieldOrSpecialUsed, enemyAnomaly } = allBoolConditionals(key)

const anomaly_disorder_dmg_ = cmpSpecialtyAndEquipped(
  key,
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
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Passive buffs
  registerBuff(
    'passive_anomProf',
    ownBuff.combat.anomProf.add(
      cmpSpecialtyAndEquipped(key, percent(subscript(phase, dm.anomProf)))
    ),
    showSpecialtyAndEquipped(key)
  ),
  // Conditional buffs
  registerBuff(
    'cond_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpSpecialtyAndEquipped(
        key,
        onFieldOrSpecialUsed.ifOn(
          cmpEq(
            own.char.attribute,
            'ether',
            enemyAnomaly.ifOn(percent(subscript(phase, dm.common_dmg_)))
          )
        )
      )
    ),
    showSpecialtyAndEquipped(key)
  ),
  // Listed once, and applied per damage type
  registerBuff(
    'cond_anomaly_disorder_dmg_',
    ownBuff.combat.buff_.add(anomaly_disorder_dmg_),
    showSpecialtyAndEquipped(key),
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
