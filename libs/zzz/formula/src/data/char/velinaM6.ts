import {
  cmpGE,
  max,
  min,
  type NumNode,
  prod,
} from '@genshin-optimizer/pando/engine'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { ifWindswept } from '../common/anomaly'
import {
  allNumConditionals,
  own,
  ownBuff,
  percent,
  registerBuff,
} from '../util'

const { m6 } = mappedStats.char.Velina
const { previousWindsweptSeconds } = allNumConditionals('Velina', false, 0)
const unlocked = cmpGE(own.char.mindscape, 6, 'infer', '')
const againstWindswept = (bonus: NumNode) =>
  cmpGE(own.char.mindscape, 6, ifWindswept(bonus))

// Only the new Windswept gets Actor_BuffDamageRatio. Abloom shares its
// anomaly damage type but has a separate target.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_Talent_04_Enemy.json
const reapplication = min(
  percent(m6.maxWindswept_),
  prod(max(0, previousWindsweptSeconds), percent(m6.windsweptPerSecond_))
)

// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_Talent_04.json
export const velinaM6 = [
  ...registerBuff(
    'm6_wind_anomBuildup_',
    ownBuff.combat.anomBuildup_.wind.add(
      againstWindswept(percent(m6.wind_anomBuildup_))
    ),
    unlocked
  ),
  ...registerBuff(
    'm6_windswept_buff_',
    ownBuff.combat.buff_.wind
      .name('anomalyDmgInst')
      .add(againstWindswept(reapplication)),
    unlocked
  ),
]
