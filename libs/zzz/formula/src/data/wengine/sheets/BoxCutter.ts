import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/BoxCutter'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'BoxCutter'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { launchedAftershock } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'physical_dmg_',
    ownBuff.combat.dmg_.physical.add(
      gate(launchedAftershock.ifOn(subscript(phase, dm.physical_dmg_)))
    )
  ),
  buff(
    'daze_',
    ownBuff.combat.dazeInc_.add(
      gate(launchedAftershock.ifOn(subscript(phase, dm.daze_)))
    )
  )
)
export default sheet
