import {
  cmpEq,
  cmpGE,
  lookup,
  max,
  min,
  type NumNode,
  prod,
  subscript,
  sum,
  tagVal,
} from '@genshin-optimizer/pando/engine'
import {
  allAttributeAnomalyKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Velina'
import { ifWindswept } from '../../common/anomaly'
import { vortexSelection, windbiteMult_ } from '../../common/vortexAttribution'
import {
  allBoolConditionals,
  allNumConditionals,
  enemyDebuff,
  namedEntries,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  registerBuffFormula,
} from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'
import { velinaAbloom } from '../velinaAbloom'
import { condensedHits, convertedHit, sweepingBuffs } from '../velinaCyclone'
import {
  ifTeaParty,
  teaPartyAnomalyBonus,
  windsweptBuffs,
} from '../velinaTeaParty'

const key: CharacterKey = 'Velina'
const active = allBoolConditionals(key)

// At two Windbite, the next Vortex spends both and summons Sweeping Cyclone.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Velina_UniqueSkill.json#L763-L861
// Cooldowns and timers, which nothing here uses yet:
// https://github.com/hiranaka99/zzz-optimizer/issues/281#issuecomment-7868501461
const { spendWindbite } = active

// Breeze in Bloom uses fractional steps of initial Energy Regen.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_UniqueSkill.json#L350-L405
const steps = prod(
  max(0, sum(own.initial.enerRegen, -dm.core.initEnerRegen)),
  1 / dm.core.enerRegenStep
)

// EX start applies a refreshable self modifier, so a single active window suffices.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Velina_Talent_03.json#L16-L39
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1561.json#L1720-L1723
const m4Atk = cmpGE(own.char.mindscape, 4, percent(dm.m4.atk_))
const m4Unlocked = cmpGE(own.char.mindscape, 4, 'infer', '')
const currentAtk = active['exSpecialAtk'].ifOn(m4Atk)

// 3.4 runs A/B: Hormone Punk expired before Windswept, but its share of
// Wind buildup still raised Windswept, the Wind part of Polarity Disorder
// and Condensed Cyclone Abloom. M4 uses the same Actor_BaseAttackRatio,
// so we infer the same weighting for M4. The captures used M0 Velina.
// https://github.com/hiranaka99/zzz-optimizer/issues/280#issuecomment-7870824139
// https://github.com/hiranaka99/zzz-optimizer/issues/280#issuecomment-7870898803
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/JsonBytes/NewAbility/SuitAbility/Suit_Ability_50431400.json#L30-L63
const { windBuildupAtk } = allNumConditionals(key, false, 0, 1)
const buildupAtk = prod(m4Atk, min(1, max(0, windBuildupAtk)))

const { m6 } = dm
const { previousWindsweptSeconds } = allNumConditionals(key, false, 0)
const m6Unlocked = cmpGE(own.char.mindscape, 6, 'infer', '')
const againstWindswept = (bonus: NumNode) =>
  cmpGE(own.char.mindscape, 6, ifWindswept(bonus))

// Only the new Windswept gets Actor_BuffDamageRatio. Abloom shares its
// anomaly damage type but has a separate target.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_Talent_04_Enemy.json
const reapplication = min(
  percent(m6.maxWindswept_),
  prod(max(0, previousWindsweptSeconds), percent(m6.windsweptPerSecond_))
)

const teaPartyReduction = ifTeaParty(percent(-dm.ability.anomBuildupResRed_))

const sheet = register(
  key,
  entriesForChar(data_gen),

  ...registerAllDmgDazeAndAnom(key, dm, convertedHit),
  condensedHits,
  velinaAbloom,
  sweepingBuffs,

  // Windswept, including its Abloom, and Wind Disorder use the ATK at buildup.
  // Vortex uses the non-Wind contributor's ATK, never Velina's M4.
  namedEntries(
    'm4_atk_',
    ownBuff.combat.atk_.add(
      lookup(
        tagVal('damageType1'),
        { anomaly: 0, disorder: 0, vortex: 0 },
        currentAtk
      )
    )
  ),
  namedEntries(
    'm4_buildup_atk_',
    ownBuff.combat.atk_.add(
      lookup(
        tagVal('damageType1'),
        { anomaly: buildupAtk, disorder: buildupAtk },
        0
      )
    )
  ),
  // Display the two windows independently without applying either twice.
  registerBuff(
    'm4_atk_',
    ownBuff.combat.atk_.add(currentAtk),
    m4Unlocked,
    false,
    false
  ),
  registerBuff(
    'm4_buildup_atk_',
    ownBuff.combat.atk_.add(buildupAtk),
    m4Unlocked,
    false,
    false
  ),

  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_Talent_04.json
  registerBuff(
    'm6_wind_anomBuildup_',
    ownBuff.combat.anomBuildup_.wind.add(
      againstWindswept(percent(m6.wind_anomBuildup_))
    ),
    m6Unlocked
  ),
  registerBuff(
    'm6_windswept_buff_',
    ownBuff.combat.buff_.wind
      .name('anomalyDmgInst')
      .add(againstWindswept(reapplication)),
    m6Unlocked
  ),

  // Only the two-Windbite branch modifies this Vortex's DMG Multiplier.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_UniqueSkill.json#L763-L840
  // 3.4: Velina need not land the trigger. With her off field, Miyabi's Frost
  // Vortex on her Wind spent both points and gained the full addition. No
  // other attribute or reverse-order spend was measured.
  // https://github.com/hiranaka99/zzz-optimizer/issues/273#issuecomment-7890698770
  registerBuff(
    'core_windbiteMult_',
    windbiteMult_.add(
      cmpEq(
        vortexSelection.vortexOwner,
        Number(data_gen.id),
        // Every member reads it, also while she has no Core Skill level because
        // she isn't in the roster.
        cmpEq(
          own.char.key,
          key,
          spendWindbite.ifOn(
            percent(subscript(own.char.core, dm.core.windbiteMult_))
          )
        )
      )
    )
  ),
  registerBuffFormula(
    'core_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      min(
        percent(dm.core.max_common_dmg_),
        prod(steps, percent(dm.core.common_dmg_))
      )
    )
  ),
  registerBuffFormula(
    'core_anomMas',
    ownBuff.combat.anomMas.add(
      min(dm.core.max_anomMas, prod(steps, dm.core.anomMas))
    )
  ),
  windsweptBuffs,
  // Catalysis and Wind both use Actor_BuffDamageRatio.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_MathSkill.json#L95-L115
  registerBuff(
    'ability_vortex_buff_',
    ownBuff.combat.buff_.addWithDmgType('vortex', teaPartyAnomalyBonus)
  ),
  // Catalysis modifies Actor_AllDamageResist without a squad check.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_Talent_01.json#L26-L41
  registerBuff(
    'm1_vortex_resIgn_',
    ownBuff.combat.resIgn_.addWithDmgType(
      'vortex',
      cmpGE(own.char.mindscape, 1, percent(dm.m1.vortex_resIgn_))
    )
  ),

  // Each landed hit replaces or refreshes one modifier, independent of the current Tint.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_UniqueSkill.json#L406-L505
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_UniqueSkill.json#L906-L950
  allAttributeAnomalyKeys.flatMap((attribute) => {
    const reduction =
      attribute === 'wind'
        ? dm.core.wind_anomBuildupResRed_
        : dm.core.tint_anomBuildupResRed_
    return registerBuff(
      `core_${attribute}_anomBuildupRes_`,
      enemyDebuff.common.anomBuildupRes_[attribute].add(
        active[`cyclone_${attribute}`].ifOn(
          sum(percent(-reduction), teaPartyReduction)
        )
      )
    )
  })
)
export default sheet
