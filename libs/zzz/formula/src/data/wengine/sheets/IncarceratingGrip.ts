import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/IncarceratingGrip'
import { allBoolConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'IncarceratingGrip'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { basicHits } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_crit_',
    ownBuff.combat.crit_.add(gate(percent(subscript(phase, dm.crit_))))
  ),
  buff(
    'cond_atk_',
    ownBuff.combat.atk_.add(
      gate(basicHits.ifOn(percent(subscript(phase, dm.atk_))))
    )
  ),
  // Ignores Wind RES in `OnHitOther`, see libs/zzz/docs/res-and-def-ignore.md:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Weapon_Ability_14163.json#L57-L64
  buff(
    'cond_wind_resIgn_',
    ownBuff.combat.direct_resIgn_.wind.add(
      gate(basicHits.ifOn(percent(subscript(phase, dm.wind_resIgn_))))
    )
  )
)
export default sheet
