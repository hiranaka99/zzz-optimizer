import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/ReverbMarkI'
import { allBoolConditionals, own, teamBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'ReverbMarkI'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { exSpecialUsed } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'impact_',
    teamBuff.combat.impact_.addOnce(
      key,
      gate(exSpecialUsed.ifOn(subscript(phase, dm.impact_)))
    )
  )
)
export default sheet
