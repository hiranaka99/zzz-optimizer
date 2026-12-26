import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/IdentityBase'
import { allBoolConditionals, own, ownBuff, registerBuff } from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'IdentityBase'
const { phase } = own.wengine

const { equipperAttacked } = allBoolConditionals(key)

const sheet = registerWengine(
  key,
  entriesForWengine(key),

  registerBuff(
    'def_',
    ownBuff.combat.def_.add(
      cmpSpecialtyAndEquipped(
        key,
        equipperAttacked.ifOn(subscript(phase, dm.def_))
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
