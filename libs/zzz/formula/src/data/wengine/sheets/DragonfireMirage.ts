import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/DragonfireMirage'
import { allBoolConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'DragonfireMirage'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { exSpecialOrEnterCombat } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_crit_',
    ownBuff.combat.crit_.add(gate(percent(subscript(phase, dm.crit_))))
  ),

  buff(
    'cond_fire_dmg_',
    ownBuff.combat.dmg_.fire.add(
      gate(exSpecialOrEnterCombat.ifOn(percent(subscript(phase, dm.fire_dmg_))))
    )
  ),
  buff(
    'cond_fire_sharp_dmg_',
    ownBuff.combat.sharp_dmg_.fire.add(
      gate(
        exSpecialOrEnterCombat.ifOn(
          percent(subscript(phase, dm.fire_sharp_dmg_))
        )
      )
    )
  )
)
export default sheet
