import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/IdentityBase'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'IdentityBase'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { equipperAttacked } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'def_',
    ownBuff.combat.def_.add(
      gate(equipperAttacked.ifOn(subscript(phase, dm.def_)))
    )
  )
)
export default sheet
