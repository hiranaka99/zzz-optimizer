import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/VortexRevolver'
import { own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'VortexRevolver'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_exSpecial_daze_',
    ownBuff.combat.dazeInc_.addWithDmgType(
      'exSpecial',
      gate(subscript(phase, dm.exSpecial_daze_))
    )
  )
)
export default sheet
