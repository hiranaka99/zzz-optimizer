import { cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/KnightsExtolment'
import {
  allNumConditionals,
  own,
  ownBuff,
  percent,
  registerBuff,
} from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'KnightsExtolment'
const { phase } = own.wengine

const { battleEdge } = allNumConditionals(key, true, 0, dm.maxStacks)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Conditional buffs
  registerBuff(
    'cond_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpSpecialtyAndEquipped(
        key,
        prod(battleEdge, percent(subscript(phase, dm.crit_dmg_)))
      )
    ),
    showSpecialtyAndEquipped(key)
  ),
  // The game ignores Ice RES in `OnHitOther`, which only covers direct hits
  // (#378):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Weapon_Ability_14159.json#L215-L222
  registerBuff(
    'cond_ice_resIgn_',
    ownBuff.combat.direct_resIgn_.ice.add(
      cmpSpecialtyAndEquipped(
        key,
        cmpGE(
          battleEdge,
          dm.stackThreshold,
          percent(subscript(phase, dm.ice_resIgn_))
        )
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
