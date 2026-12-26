import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/CinderCobalt'
import { allBoolConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'CinderCobalt'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { enteringCombatOrSwitchingIn } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'enteringCombatOrSwitchingIn_atk_',
    ownBuff.combat.atk_.add(
      gate(enteringCombatOrSwitchingIn.ifOn(percent(subscript(phase, dm.atk_))))
    )
  )
)
export default sheet
