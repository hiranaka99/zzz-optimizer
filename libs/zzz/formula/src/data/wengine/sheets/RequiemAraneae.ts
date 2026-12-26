import { cmpEq, cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/RequiemAraneae'
import { allNumConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'RequiemAraneae'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { electricExSpecialUsed } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'cond_anomProf',
    ownBuff.combat.anomProf.add(
      gate(
        cmpEq(
          own.char.attribute,
          'electric',
          prod(electricExSpecialUsed, subscript(phase, dm.anomProf))
        )
      )
    )
  ),
  buff(
    'cond_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      gate(
        cmpEq(
          own.char.attribute,
          'electric',
          cmpGE(
            electricExSpecialUsed,
            dm.stackThreshold,
            percent(subscript(phase, dm.common_dmg_))
          )
        )
      )
    )
  ),
  buff(
    'cond_disorder_dmg_',
    ownBuff.combat.buff_.addWithDmgType(
      'disorder',
      gate(
        cmpEq(
          own.char.attribute,
          'electric',
          cmpGE(
            electricExSpecialUsed,
            dm.stackThreshold,
            percent(subscript(phase, dm.disorder_dmg_))
          )
        )
      )
    )
  )
)
export default sheet
