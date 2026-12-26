import { cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/SharpenedStinger'
import { allNumConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'SharpenedStinger'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { predatoryInstinct } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'physical_dmg_',
    ownBuff.combat.dmg_.physical.add(
      gate(prod(predatoryInstinct, subscript(phase, dm.physical_dmg_)))
    )
  ),
  buff(
    'anomBuildup_',
    ownBuff.combat.anomBuildup_.add(
      gate(
        cmpGE(
          predatoryInstinct,
          dm.stackThreshold,
          subscript(phase, dm.anomBuildup_)
        )
      )
    )
  )
)
export default sheet
