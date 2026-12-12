import { cmpGE, lookup, tagVal } from '@genshin-optimizer/pando/engine'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  registerBuff,
} from '../util'

// EX start applies a refreshable self modifier, so a single active window suffices.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_Talent_03.json
const { exSpecialAtk, windBuildupAtk } = allBoolConditionals('Velina')
const bonus = cmpGE(
  own.char.mindscape,
  4,
  percent(mappedStats.char.Velina.m4.atk_)
)
const unlocked = cmpGE(own.char.mindscape, 4, 'infer', '')
const current = exSpecialAtk.ifOn(bonus)
const stored = windBuildupAtk.ifOn(bonus)

export const velinaM4 = [
  // Windswept, including its Abloom, and Wind Disorder use the ATK at buildup.
  ownBuff.combat.atk_.add(
    // Vortex uses the non-Wind contributor's ATK, never Velina's M4.
    lookup(
      tagVal('damageType1'),
      { anomaly: stored, disorder: stored, vortex: 0 },
      current
    )
  ),
  // Display the two windows independently without applying either twice.
  ...registerBuff(
    'm4_atk_',
    ownBuff.combat.atk_.add(current),
    unlocked,
    false,
    false
  ),
  ...registerBuff(
    'm4_buildup_atk_',
    ownBuff.combat.atk_.add(stored),
    unlocked,
    false,
    false
  ),
]
