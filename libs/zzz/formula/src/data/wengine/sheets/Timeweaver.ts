import { cmpGE, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/Timeweaver'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'Timeweaver'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { hit_anomaly } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_electric_anomBuildup_',
    ownBuff.combat.anomBuildup_.electric.add(
      gate(subscript(phase, dm.electric_anom_buildup_))
    )
  ),

  buff(
    'cond_anomProf',
    ownBuff.combat.anomProf.add(
      gate(hit_anomaly.ifOn(subscript(phase, dm.anomProf)))
    )
  ),
  buff(
    'passive_disorder_dmg_',
    ownBuff.combat.buff_.addWithDmgType(
      'disorder',
      gate(
        cmpGE(
          own.final.anomProf,
          dm.anomProf_thresh,
          subscript(phase, dm.disorder_dmg_)
        )
      )
    )
  )
)
export default sheet
