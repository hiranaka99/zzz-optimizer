import { cmpEq, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/SolExuvia'
import { allBoolConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'SolExuvia'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { eclipse } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff('passive_crit_', ownBuff.combat.crit_.add(gate(percent(dm.crit_)))),
  // Ignores Ether RES in `OnHitOther`, see libs/zzz/docs/res-and-def-ignore.md:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Weapon_Ability_14155.json#L70-L77
  buff(
    'cond_ether_resIgn_',
    ownBuff.combat.direct_resIgn_.ether.add(
      gate(
        cmpEq(
          own.char.key,
          'Pyrois',
          eclipse.ifOn(percent(subscript(phase, dm.ether_resIgn_)))
        )
      )
    )
  )
)
export default sheet
