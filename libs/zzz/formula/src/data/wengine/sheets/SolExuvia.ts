import { cmpEq, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/SolExuvia'
import {
  allBoolConditionals,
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

const key: WengineKey = 'SolExuvia'
const { phase } = own.wengine

const { eclipse } = allBoolConditionals(key)

const sheet = registerWengine(
  key,
  entriesForWengine(key),

  registerBuff(
    'passive_crit_',
    ownBuff.combat.crit_.add(cmpSpecialtyAndEquipped(key, percent(dm.crit_))),
    showSpecialtyAndEquipped(key)
  ),
  // Ignores Ether RES in `OnHitOther`, see libs/zzz/docs/res-and-def-ignore.md:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Weapon_Ability_14155.json#L70-L77
  registerBuff(
    'cond_ether_resIgn_',
    ownBuff.combat.direct_resIgn_.ether.add(
      cmpSpecialtyAndEquipped(
        key,
        cmpEq(
          own.char.key,
          'Pyrois',
          eclipse.ifOn(percent(subscript(phase, dm.ether_resIgn_)))
        )
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
