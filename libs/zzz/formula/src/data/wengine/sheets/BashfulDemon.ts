import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/BashfulDemon'
import { allNumConditionals, own, ownBuff, percent, teamBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'BashfulDemon'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { launch_ex_attack } = allNumConditionals(key, true, 0, 4)

const sheet = registerWengine(
  key,

  buff(
    'passive_ice_dmg_',
    ownBuff.combat.dmg_.ice.add(gate(subscript(phase, dm.ice_)))
  ),

  buff(
    'team_atk_',
    teamBuff.combat.atk_.addOnce(
      key,
      gate(prod(launch_ex_attack, percent(subscript(phase, dm.atk_))))
    )
  )
)
export default sheet
