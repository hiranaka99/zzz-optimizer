import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/GildedBlossom'
import { own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'GildedBlossom'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_atk_',
    ownBuff.combat.atk_.add(
      // TODO: remove the prod when parsing is (maybe) fixed
      gate(prod(subscript(phase, dm.passive_atk_), 1 / 100))
    )
  ),
  buff(
    'passive_exSpecial_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'exSpecial',
      gate(subscript(phase, dm.passive_exSpecial_dmg_))
    )
  )
)
export default sheet
