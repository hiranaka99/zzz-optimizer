import {
  cmpGE,
  lookup,
  max,
  min,
  prod,
  tagVal,
} from '@genshin-optimizer/pando/engine'
import dm from '@genshin-optimizer/zzz/stats/char/Velina'
import {
  allBoolConditionals,
  allNumConditionals,
  namedEntries,
  own,
  ownBuff,
  percent,
  registerBuff,
} from '../util'

// EX start applies a refreshable self modifier, so a single active window suffices.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Velina_Talent_03.json#L16-L39
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1561.json#L1720-L1723
const { exSpecialAtk } = allBoolConditionals('Velina')
const bonus = cmpGE(own.char.mindscape, 4, percent(dm.m4.atk_))
const unlocked = cmpGE(own.char.mindscape, 4, 'infer', '')
const current = exSpecialAtk.ifOn(bonus)

// 3.4 runs A/B: Hormone Punk expired before Windswept, but its share of
// Wind buildup still raised Windswept, the Wind part of Polarity Disorder
// and Condensed Cyclone Abloom. M4 uses the same Actor_BaseAttackRatio,
// so we infer the same weighting for M4. The captures used M0 Velina.
// https://github.com/hiranaka99/zzz-optimizer/issues/280#issuecomment-7870824139
// https://github.com/hiranaka99/zzz-optimizer/issues/280#issuecomment-7870898803
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/JsonBytes/NewAbility/SuitAbility/Suit_Ability_50431400.json#L30-L63
const { windBuildupAtk } = allNumConditionals('Velina', false, 0, 1)
const stored = prod(bonus, min(1, max(0, windBuildupAtk)))

export const velinaM4 = [
  // Windswept, including its Abloom, and Wind Disorder use the ATK at buildup.
  // Vortex uses the non-Wind contributor's ATK, never Velina's M4.
  ...namedEntries(
    'm4_atk_',
    ownBuff.combat.atk_.add(
      lookup(
        tagVal('damageType1'),
        { anomaly: 0, disorder: 0, vortex: 0 },
        current
      )
    )
  ),
  ...namedEntries(
    'm4_buildup_atk_',
    ownBuff.combat.atk_.add(
      lookup(tagVal('damageType1'), { anomaly: stored, disorder: stored }, 0)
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
