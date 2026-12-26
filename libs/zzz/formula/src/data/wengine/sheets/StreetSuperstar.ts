import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/StreetSuperstar'
import { allNumConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'StreetSuperstar'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { charge } = allNumConditionals(key, true, 0, dm.max_stack)

const sheet = registerWengine(
  key,

  buff(
    'cond_ult_dmg_',
    ownBuff.combat.common_dmg_.addWithDmgType(
      'ult',
      gate(prod(charge, subscript(phase, dm.dmg_)))
    )
  )
)
export default sheet
