import { objMap } from '@genshin-optimizer/common/util'
import type { NumNode } from '@genshin-optimizer/pando/engine'
import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Vivian'
import { primaryAnomaly } from '../../common/anomaly'
import {
  allBoolConditionals,
  allNumConditionals,
  customDmg,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  statScaledBaseDmg,
  team,
  teamBuff,
} from '../../util'
import { abloomSource, listAbloom, listAbloomShares } from '../abloomSource'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
  splitAttributeOverride,
} from '../util'

const key: CharacterKey = 'Vivian'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { abloom, prophecy, fluttering_featherbloom_used } =
  allBoolConditionals(key)
// Potential: stacks from using Basic Attack: Featherbloom. The stack cap (3)
// is the same at every Potential Awakening level and 0 below them, so the
// max over the levels is that cap
const { featherbloom_stacks } = allNumConditionals(
  key,
  true,
  0,
  Math.max(...dm.potential.max_stacks)
)
// M6: Guard Feathers that Fluttering Frock - Suspension or Plunge consumed.
// They use up all that Vivian has, so the number is the user's to set
const { guard_feathers_consumed } = allNumConditionals(
  key,
  true,
  0,
  dm.m6.max_guard_feathers_consumed
)

const abilityCheck = (node: NumNode | number) =>
  cmpGE(
    sum(team.common.count.withSpecialty('anomaly'), team.common.count.ether),
    3,
    node
  )
const m4_crit_ = ownBuff.combat.crit_.add(cmpGE(char.mindscape, 4, percent(1)))
// Enhanced kit hits are hidden below Potential Lv. 1
const enhancedKit = { cond: cmpGE(char.potential, 1, 'infer', '') }
// Potential Awakening: Basic Attack: Featherbloom only
const potential_featherbloom_anomBuildup_ = ownBuff.combat.anomBuildup_.add(
  percent(subscript(char.potential, dm.potential.featherbloom_anomBuildup_))
)
// M2 supplies the full multiplier, while Potential Awakening supplies a bonus.
const m2AbloomMult = percent(cmpGE(char.mindscape, 2, dm.m2.abloom_bonus, 1))
const potentialAbloomMult = percent(
  sum(1, subscript(char.potential, dm.potential.abloom_ratio_))
)
/** Her Core Passive Abloom multiplier for one attribute's ratio `dmg` */
const coreAbloom = (dmg: readonly number[]) =>
  percent(
    prod(
      percent(subscript(char.core, dmg)),
      percent(1 / dm.core.anomProf_step),
      own.final.anomProf,
      m2AbloomMult,
      potentialAbloomMult
    )
  )
// Wind: https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1331.json#L1718
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/VivianAbility/Vivian_UniqueSkill.json#L313-L328
const abloomShares = {
  ether: coreAbloom(dm.core.dmg_ether),
  electric: coreAbloom(dm.core.dmg_electric),
  fire: coreAbloom(dm.core.dmg_fire),
  physical: coreAbloom(dm.core.dmg_physical),
  ice: coreAbloom(dm.core.dmg_ice),
  wind: coreAbloom(dm.core.dmg_wind),
}
// M2's RES ignore covers only hits tagged `Vivian_TriggerBuffAttack`, Vivian's
// own trigger, not the squad's Anomaly DMG.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/JsonBytes/NewAbility/AvatarAbility/VivianAbility/Vivian_Talent_02.json#L17-L34
const m2AbloomResIgn = cmpGE(char.mindscape, 2, percent(dm.m2.resIgn_))
const abloomBonuses = { resIgn_: { name: 'm2_resIgn_', value: m2AbloomResIgn } }

// M6's special Abloom deals the Core Passive's share once per Guard Feather
// consumed, and the game triggers it only with at least one:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/VivianAbility/Vivian_Talent_04.json#L58-L77
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/VivianAbility/Vivian_Talent_04.json#L100-L124
// It runs the same actions as Featherbloom's Abloom (`AnimEventIDs`). They apply
// M2's multiplier (`AS_TalentMultipleDamage`) and the Potential bonus
// (`_AS_AbloomUpgradeDamage`), and tag the hit `Vivian_TriggerBuffAttack`, which
// M2's RES ignore looks for.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/VivianAbility/Vivian_UniqueSkill.json#L161-L360
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/VivianAbility/Vivian_Talent_02.json#L19-L33
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Vivian_UniqueSkill_Upgrade_01.json#L72-L94
const m6Feathers = cmpGE(char.mindscape, 6, guard_feathers_consumed)
const m6AbloomShares = objMap(abloomShares, (share) =>
  percent(prod(share, m6Feathers))
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic hits 1-3 are physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFeatheredStrike',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFeatheredStrike',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFeatheredStrike',
      2,
      { damageType1: 'basic' },
      'atk'
    ),
    // Dash attack is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackSilverThornedMelody',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    // Per-hit buffs
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFlutteringFrockSuspension',
      0,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      m4_crit_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFeatherbloom',
      0,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      m4_crit_,
      potential_featherbloom_anomBuildup_
    ),
    // Enhanced kit EX Special Attacks
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackFlutteringFrockPlunge',
      0,
      { ...baseTag, damageType1: 'exSpecial' },
      'atk',
      enhancedKit,
      m4_crit_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackNoblewomanTwirl',
      0,
      { ...baseTag, damageType1: 'exSpecial' },
      'atk',
      enhancedKit
    ),
    // "dealing Physical DMG and Ether DMG", from the single row 1331015. The
    // game data has no split. In combat logs of the 3.4.3 to 3.4.5 betas (ZZZ
    // Analytics runs run_1794376095258_xo5hwi6 and run_1795001117350_94cs33i,
    // see #512), its 195.2% at Lv. 12 is a 48.8% Physical hit without Anomaly
    // Buildup and a 146.4% Ether hit with all of it. How they share the Daze is
    // unknown.
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1331.json#L1276-L1277
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1331.json#L1291-L1343
    splitAttributeOverride(
      dm,
      'assist',
      'QuickAssistFrostwingGuard',
      0,
      { attribute: 'ether', damageType1: 'quickAssist' },
      { attribute: 'physical', share: 0.25 }
    )
  ),

  // The text gives no damage type. All 712 ticks (skill 1331020) in the combat
  // logs of the 3.4.3 to 3.4.5 betas carry both tags of her Basic Attacks,
  // `AttackNormal` and `Normal`, next to `AvatarThinkIntervalDmgTag` (ZZZ
  // Analytics runs run_1794376095258_xo5hwi6, run_1795001117350_94cs33i,
  // run_1795653839429_4a9d59f and run_1795709593231_xrqop0y, see #512). Basic
  // Attack DMG bonuses look for the first two, e.g. the one below. No logged
  // run had such a bonus active.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/AbyssS2_GlobalBuff_Day4_03.json#L30-L45
  ...customDmg(
    'core_prophecy_dmg',
    { ...baseTag, damageType1: 'basic' },
    statScaledBaseDmg(own.final.atk, dm.core.dmg)
  ),

  // Buffs
  abloomSource({
    name: 'coreAbloomDmg',
    owner: key,
    active: abloom.ifOn(1),
    shares: abloomShares,
    bonuses: abloomBonuses,
  }),
  listAbloomShares('core', abloomShares, (share) => abloom.ifOn(share)),
  registerBuff(
    'ability_corruption_dmg_',
    // The Ether group list excludes Catalysis, even when it settles Corruption.
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/JsonBytes/NewAbility/AvatarAbility/VivianAbility/Vivian_MathSkill.json#L34-L54
    teamBuff.combat.buff_.ether
      .withTag(primaryAnomaly)
      .add(abilityCheck(percent(dm.ability.ether_anom_dmg_)))
  ),
  registerBuff(
    'ability_corruption_disorder_dmg_',
    teamBuff.combat.buff_.ether.addWithDmgType(
      'disorder',
      abilityCheck(percent(dm.ability.ether_anom_dmg_))
    )
  ),
  registerBuff(
    'potential_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      prod(
        featherbloom_stacks,
        percent(subscript(char.potential, dm.potential.common_dmg_))
      )
    )
  ),
  registerBuff(
    'potential_anomMas',
    ownBuff.combat.anomMas.add(
      prod(featherbloom_stacks, subscript(char.potential, dm.potential.anomMas))
    )
  ),
  registerBuff(
    'm1_anomaly_dmg_',
    teamBuff.combat.buff_.addWithDmgType(
      'anomaly',
      cmpGE(
        char.mindscape,
        1,
        prophecy.ifOn(percent(dm.m1.anomaly_disorder_dmg_))
      )
    )
  ),
  registerBuff(
    'm1_disorder_dmg_',
    teamBuff.combat.buff_.addWithDmgType(
      'disorder',
      cmpGE(char.mindscape, 1, prophecy.ifOn(dm.m1.anomaly_disorder_dmg_))
    )
  ),
  registerBuff(
    'm2_ether_anomBuildup_',
    ownBuff.combat.anomBuildup_.ether.add(
      cmpGE(char.mindscape, 2, dm.m2.ether_anomBuildup_)
    )
  ),
  listAbloom('m2_resIgn_', 'resIgn_', m2AbloomResIgn),
  registerBuff('m4_crit_', m4_crit_, undefined, undefined, false),
  registerBuff(
    'm4_atk_',
    ownBuff.combat.atk_.add(
      cmpGE(char.mindscape, 4, fluttering_featherbloom_used.ifOn(dm.m4.atk_))
    )
  ),
  registerBuff(
    'potential_featherbloom_anomBuildup_',
    potential_featherbloom_anomBuildup_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'potential_disorder_dmg_',
    teamBuff.combat.buff_.addWithDmgType(
      'disorder',
      percent(subscript(char.potential, dm.potential.disorder_dmg_))
    )
  ),
  registerBuff(
    'm6_ether_dmg_',
    ownBuff.combat.dmg_.ether.add(cmpGE(char.mindscape, 6, dm.m6.ether_dmg_))
  ),
  abloomSource({
    name: 'm6_guard_feather_abloom_dmg',
    owner: key,
    active: m6Feathers,
    shares: m6AbloomShares,
    bonuses: abloomBonuses,
  }),
  listAbloomShares('m6', m6AbloomShares, (share) => share)
)
export default sheet
