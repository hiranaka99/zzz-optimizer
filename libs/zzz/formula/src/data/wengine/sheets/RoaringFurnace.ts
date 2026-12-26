import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/RoaringFurnace'
import {
  allNumConditionals,
  namedEntries,
  own,
  ownBuff,
  percent,
  teamBuff,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'RoaringFurnace'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { chainOrUlt } = allNumConditionals(key, true, 0, dm.maxStacks)

const exSpecial_chain_ult_dazeInc_ = gate(
  percent(subscript(phase, dm.exSpecial_chain_ult_dazeInc_))
)

const sheet = registerWengine(
  key,

  // Listed once, and applied per damage type
  buff(
    'exSpecial_chain_ult_dazeInc_',
    ownBuff.combat.dazeInc_.add(exSpecial_chain_ult_dazeInc_),
    undefined,
    false
  ),
  namedEntries(
    'exSpecial_chain_ult_dazeInc_',
    ...(['exSpecial', 'chain', 'ult'] as const).map((type) =>
      ownBuff.combat.dazeInc_.addWithDmgType(type, exSpecial_chain_ult_dazeInc_)
    )
  ),

  // Fire DMG triggers it, and it raises the DMG of every Attribute:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Weapon_Ability_14139_1.json#L42-L77
  buff(
    'team_chainOrUlt_common_dmg_',
    teamBuff.combat.common_dmg_.addOnce(
      key,
      gate(prod(chainOrUlt, percent(subscript(phase, dm.common_dmg_))))
    )
  )
)
export default sheet
