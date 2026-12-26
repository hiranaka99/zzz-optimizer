import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/StarlightEngine'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'StarlightEngine'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { dodgecounter_quickassist } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'cond_dmg_',
    ownBuff.combat.atk_.add(
      gate(dodgecounter_quickassist.ifOn(subscript(phase, dm.atk_)))
    )
  )
)
export default sheet
