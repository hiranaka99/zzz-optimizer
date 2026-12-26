import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/ReverbMarkI'
import { allBoolConditionals, own, registerBuff, teamBuff } from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'ReverbMarkI'
const { phase } = own.wengine

const { exSpecialUsed } = allBoolConditionals(key)

const sheet = registerWengine(
  key,
  entriesForWengine(key),

  registerBuff(
    'impact_',
    teamBuff.combat.impact_.addOnce(
      key,
      cmpSpecialtyAndEquipped(
        key,
        exSpecialUsed.ifOn(subscript(phase, dm.impact_))
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
