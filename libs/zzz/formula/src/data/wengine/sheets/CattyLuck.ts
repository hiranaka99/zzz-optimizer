import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/CattyLuck'
import { allBoolConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'CattyLuck'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { exSpecialUsed } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_def_',
    ownBuff.combat.def_.add(gate(percent(subscript(phase, dm.def_))))
  ),

  buff(
    'cond_def_',
    ownBuff.combat.def_.add(
      gate(exSpecialUsed.ifOn(percent(subscript(phase, dm.addl_def_))))
    )
  )
)
export default sheet
