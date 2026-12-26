import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/ReverbMarkII'
import { allBoolConditionals, own, teamBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'ReverbMarkII'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { exSpecialOrChainUsed } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'anomMas',
    teamBuff.combat.anomMas.addOnce(
      key,
      gate(exSpecialOrChainUsed.ifOn(subscript(phase, dm.anomMas_anomProf)))
    )
  ),
  buff(
    'anomProf',
    teamBuff.combat.anomProf.addOnce(
      key,
      gate(exSpecialOrChainUsed.ifOn(subscript(phase, dm.anomMas_anomProf)))
    )
  )
)
export default sheet
