import { sum } from '@genshin-optimizer/pando/engine'
import { allAttributeAnomalyKeys } from '@genshin-optimizer/zzz/consts'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  enemyDebuff,
  percent,
  registerBuff,
} from '../util'
import { ifTeaParty } from './velinaTeaParty'

const dm = mappedStats.char.Velina
const active = allBoolConditionals('Velina')
const extra = ifTeaParty(percent(-dm.ability.anomBuildupResRed_))

// Each landed hit replaces or refreshes one modifier, independent of the current Tint.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_UniqueSkill.json#L406-L505
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_UniqueSkill.json#L906-L950
export const cycloneReductions = allAttributeAnomalyKeys.flatMap(
  (attribute) => {
    const reduction =
      attribute === 'wind'
        ? dm.core.wind_anomBuildupResRed_
        : dm.core.tint_anomBuildupResRed_
    return registerBuff(
      `core_${attribute}_anomBuildupRes_`,
      enemyDebuff.common.anomBuildupRes_[attribute].add(
        active[`cyclone_${attribute}`].ifOn(sum(percent(-reduction), extra))
      )
    )
  }
)
