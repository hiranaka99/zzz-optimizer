import {
  constant,
  max,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/BloodmarrowCoffer'
import { own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'BloodmarrowCoffer'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      gate(
        min(
          percent(subscript(phase, dm.max_dmg_)),
          prod(
            max(0, sum(own.final.crit_, percent(-dm.crit_threshold))),
            constant(100),
            percent(subscript(phase, dm.dmg_))
          )
        )
      )
    )
  )
)
export default sheet
