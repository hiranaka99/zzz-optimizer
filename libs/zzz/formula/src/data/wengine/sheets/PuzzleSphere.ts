import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/PuzzleSphere'
import { allBoolConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'PuzzleSphere'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { launchingExSpecial, targetHpBelow50 } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'launchingExSpecial_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      gate(launchingExSpecial.ifOn(percent(subscript(phase, dm.crit_dmg_))))
    )
  ),
  buff(
    'targetHpBelow50_exSpecial_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'exSpecial',
      gate(targetHpBelow50.ifOn(percent(subscript(phase, dm.exSpecial_dmg_))))
    )
  )
)
export default sheet
