import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/Metanukimorphosis'
import { allBoolConditionals, own, ownBuff, teamBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'Metanukimorphosis'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { physical_exSpecial_ult, aftershock } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'physical_exSpecial_ult_anomMas',
    ownBuff.combat.anomMas.add(
      gate(physical_exSpecial_ult.ifOn(subscript(phase, dm.anomMas)))
    )
  ),
  buff(
    'aftershock_team_anomProf',
    teamBuff.combat.anomProf.addOnce(
      key,
      gate(aftershock.ifOn(subscript(phase, dm.anomProf)))
    )
  )
)
export default sheet
