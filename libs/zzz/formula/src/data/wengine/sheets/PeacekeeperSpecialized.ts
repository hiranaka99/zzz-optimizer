import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/PeacekeeperSpecialized'
import {
  allBoolConditionals,
  namedEntries,
  own,
  ownBuff,
  registerBuff,
} from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'PeacekeeperSpecialized'
const { phase } = own.wengine

const { shielded } = allBoolConditionals(key)

const exSpecial_assistFollowUp_anomBuildup_ = cmpSpecialtyAndEquipped(
  key,
  subscript(phase, dm.passive_exSpecial_assist_anomBuildup_)
)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Passive buffs
  // Listed once, and applied per damage type
  registerBuff(
    'passive_exSpecial_assistFollowUp_anomBuildup_',
    ownBuff.combat.anomBuildup_.add(exSpecial_assistFollowUp_anomBuildup_),
    showSpecialtyAndEquipped(key),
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

  // Conditional buffs
  registerBuff(
    'enerRegen',
    ownBuff.combat.enerRegen.add(
      cmpSpecialtyAndEquipped(
        key,
        shielded.ifOn(subscript(phase, dm.enerRegen))
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
