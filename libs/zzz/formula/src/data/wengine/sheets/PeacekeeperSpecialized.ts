import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/PeacekeeperSpecialized'
import { allBoolConditionals, namedEntries, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'PeacekeeperSpecialized'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { shielded } = allBoolConditionals(key)

const exSpecial_assistFollowUp_anomBuildup_ = gate(
  subscript(phase, dm.passive_exSpecial_assist_anomBuildup_)
)

const sheet = registerWengine(
  key,

  // Listed once, and applied per damage type
  buff(
    'passive_exSpecial_assistFollowUp_anomBuildup_',
    ownBuff.combat.anomBuildup_.add(exSpecial_assistFollowUp_anomBuildup_),
    undefined,
    false
  ),
  namedEntries(
    'passive_exSpecial_assistFollowUp_anomBuildup_',
    ...(['exSpecial', 'assistFollowUp'] as const).map((type) =>
      ownBuff.combat.anomBuildup_.addWithDmgType(
        type,
        exSpecial_assistFollowUp_anomBuildup_
      )
    )
  ),

  buff(
    'enerRegen',
    ownBuff.combat.enerRegen.add(
      gate(shielded.ifOn(subscript(phase, dm.enerRegen)))
    )
  )
)
export default sheet
