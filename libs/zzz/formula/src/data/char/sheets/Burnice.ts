import {
  cmpEq,
  cmpGE,
  cmpNE,
  constant,
  max,
  min,
  prod,
  subscript,
  sum,
  tagVal,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Burnice'
import {
  allBoolConditionals,
  allNumConditionals,
  customAnomalyBuildup,
  customDmg,
  hitDmgMult,
  hitDmgPart,
  namedEntries,
  notOwnBuff,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  statScaledBaseDmg,
  target,
  team,
  teamBuff,
} from '../../util'
import { abloomSource, listAbloomShares } from '../abloomSource'
import {
  anomalyMultipliers,
  anomalyShareDmg,
  dmgDazeAndAnomOverride,
  enhancedAttackGate,
  entriesForChar,
  gainedTypeOverride,
  getBaseTag,
  mindscapeGate,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Burnice'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { exSpecial_active, abloom } = allBoolConditionals(key)
const { thermal_penetration } = allNumConditionals(key, true, 0, dm.m2.stacks)

// EX Special Attack: Intense Heat Tossing Method (3.4 char_Burnice_gen.json).
// The text rounds the Physical share to 40%. In game every attribute deals the
// same 300% ATK Anomaly DMG, which the other shares match exactly:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L6425-L6443
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Burnice_UpGrade_YuJin.json#L158-L333
// Wind: https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1171.json#L844
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Burnice_UpGrade_YuJin.json#L308-L336
const abloomShares = {
  ether: percent(4.8),
  electric: percent(2.4),
  fire: percent(6),
  physical: percent(3 / anomalyMultipliers.physical),
  ice: percent(0.6),
  wind: percent(0.24),
}

const core_afterburn_dmg_ = ownBuff.combat.common_dmg_.add(
  min(
    percent(dm.core.max_afterburn_dmg_),
    prod(
      percent(1 / dm.core.anomProf_step),
      percent(dm.core.afterburn_dmg_),
      own.final.anomProf
    )
  )
)
const ability_fire_anomBuildup_ = ownBuff.combat.anomBuildup_.fire.add(
  cmpGE(
    sum(
      team.common.count.withSpecialty('anomaly'),
      team.common.count.withFaction('SonsOfCalydon')
    ),
    3,
    dm.ability.fire_anomBuildup
  )
)
const m1_afterburn_fire_anomBuildup_ = ownBuff.combat.anomBuildup_.fire.add(
  cmpGE(char.mindscape, 1, dm.m1.afterburn_fire_anomBuildup_)
)
/** What Mindscape 6 ignores of the enemy's Fire RES while Double Shot is active */
const m6_resIgn = cmpGE(
  char.mindscape,
  6,
  exSpecial_active.ifOn(dm.m6.exSpecial_specialAfterburn_burn_fire_resIgn_)
)
const m6_fire_resIgn_ = ownBuff.combat.resIgn_.fire.add(m6_resIgn)
/** 1 from Potential Lv. 1, which unlocks the enhanced kit */
const enhancedKit = cmpGE(char.potential, 1, 1)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic Direct Flame Blend hit 2 is physical, hit 1 partially physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackDirectFlameBlend',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    // Dodge Fluttering Steps is partially physical
    // Per-hit buffs
    // Also counts as Assist Attack DMG from Potential Lv. 1 (HakushinData
    // c89ce79, character/1171.json:265-272)
    gainedTypeOverride(
      dm,
      'basic',
      'BasicAttackMixedFlameBlend',
      0,
      { ...baseTag, damageType1: 'basic' },
      { skillType2: 'assistSkill' },
      enhancedKit,
      ability_fire_anomBuildup_
    ),
    gainedTypeOverride(
      dm,
      'basic',
      'BasicAttackMixedFlameBlend',
      1,
      { ...baseTag, damageType1: 'basic' },
      { skillType2: 'assistSkill' },
      enhancedKit,
      ability_fire_anomBuildup_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackIntenseHeatStirringMethod',
      0,
      { ...baseTag, damageType1: 'exSpecial' },
      'atk',
      undefined,
      ability_fire_anomBuildup_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackIntenseHeatStirringMethod',
      1,
      { ...baseTag, damageType1: 'exSpecial' },
      'atk',
      undefined,
      ability_fire_anomBuildup_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackIntenseHeatStirringMethodDoubleShot',
      0,
      { ...baseTag, damageType1: 'exSpecial' },
      'atk',
      undefined,
      ability_fire_anomBuildup_,
      m6_fire_resIgn_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackIntenseHeatStirringMethodDoubleShot',
      1,
      { ...baseTag, damageType1: 'exSpecial' },
      'atk',
      undefined,
      ability_fire_anomBuildup_,
      m6_fire_resIgn_
    ),
    // Enhanced-only hit (HakushinData c89ce79, character/1171.json:842-845 and
    // 1192-1247). Fire Kindling lists all four of its attack properties:
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/BurniceAbility/Burnice_MathSkill.json#L52-L55
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackIntenseHeatTossingMethod',
      0,
      { ...baseTag, damageType1: 'exSpecial' },
      'atk',
      ...enhancedAttackGate(),
      ability_fire_anomBuildup_
    )
  ),

  ...customDmg(
    'core_afterburn_dmg',
    { ...baseTag, skillType1: 'assistSkill' },
    prod(
      own.final.atk,
      hitDmgMult(
        sum(
          hitDmgPart('base', subscript(char.core, dm.core.afterburn_dmg)),
          cmpGE(char.mindscape, 1, hitDmgPart('m1Bonus', dm.m1.afterburn_dmg))
        )
      )
    ),
    undefined,
    core_afterburn_dmg_,
    ability_fire_anomBuildup_,
    m1_afterburn_fire_anomBuildup_
  ),
  ...customAnomalyBuildup(
    'core_afterburn_anomBuildup',
    {
      ...baseTag,
      skillType1: 'assistSkill',
    },
    constant(60),
    undefined,
    core_afterburn_dmg_,
    ability_fire_anomBuildup_,
    m1_afterburn_fire_anomBuildup_
  ),
  // Mindscape 1 and the Core Passive's Anomaly Proficiency bonus both cover the
  // special Afterburn (`Burnice_Explode_AttackProperty_01_Talent_02`):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/BurniceAbility/Burnice_Talent_01.json#L59-L73
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/BurniceAbility/Burnice_UniqueSkill.json#L406-L452
  ...customDmg(
    'm6_additional_afterburn_dmg',
    { ...baseTag, skillType1: 'assistSkill' },
    ...mindscapeGate(
      6,
      statScaledBaseDmg(
        own.final.atk,
        sum(
          hitDmgPart('base', dm.m6.special_afterburn_dmg),
          hitDmgPart('m1Bonus', dm.m1.afterburn_dmg)
        )
      )
    ),
    core_afterburn_dmg_,
    m6_fire_resIgn_
  ),
  // A hit on top of the running Burn when Double Shot's fire blast lands, once
  // every 20s per target (HakushinData c89ce79, character/1171.json:1895). It
  // leaves the original alone. The game sets `OverrideFinalDamageRatio` to 9,
  // 900% ATK, which is the text's 1,800% of Burn's 50% ATK tick.
  // Burnice is the attacker, whoever inflicted the Burn. Unconfirmed: whose
  // stats the original uses then. This takes Burnice's own Burn.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/BurniceAbility/Burnice_Talent_04.json#L45-L81
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/AbilityConfigTemplateTb.json#L6255-L6259
  ...anomalyShareDmg(
    'm6_burn_dmg',
    'fire',
    percent(dm.m6.additional_burn_dmg),
    { cond: cmpGE(char.mindscape, 6, 'infer', '') },
    // Gate the final hit, since flat DMG is added after Base DMG
    ownBuff.formula.anomalyDmg.add(cmpGE(char.mindscape, 6, 1))
  ),

  // Buffs
  abloomSource({
    name: 'exSpecialAbloomDmg',
    owner: key,
    active: abloom.ifOn(enhancedKit),
    shares: abloomShares,
  }),
  listAbloomShares(
    'exSpecial',
    abloomShares,
    (share) => abloom.ifOn(share),
    cmpGE(enhancedKit, 1, 'infer', '')
  ),
  registerBuff(
    'core_afterburn_dmg_',
    core_afterburn_dmg_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'ability_fire_anomBuildup_',
    ability_fire_anomBuildup_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'potential_anomMas',
    ownBuff.combat.anomMas.add(
      min(
        dm.potential.max_anomMas,
        prod(
          max(0, sum(own.initial.enerRegen, -dm.potential.initial_enerRegen)),
          subscript(char.potential, dm.potential.anomMas),
          percent(1 / dm.potential.enerRegenStep)
        )
      )
    )
  ),
  registerBuff(
    'potential_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      min(
        percent(dm.potential.max_common_dmg_),
        prod(
          max(0, sum(own.initial.enerRegen, -dm.potential.initial_enerRegen)),
          subscript(char.potential, dm.potential.common_dmg_),
          percent(1 / dm.potential.enerRegenStep)
        )
      )
    )
  ),
  registerBuff(
    'm1_afterburn_fire_anomBuildup_',
    m1_afterburn_fire_anomBuildup_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm2_pen_',
    teamBuff.combat.pen_.add(
      cmpGE(char.mindscape, 2, prod(thermal_penetration, percent(dm.m2.pen_)))
    )
  ),
  registerBuff(
    'm4_exSpecial_crit_',
    ownBuff.combat.crit_.addWithDmgType(
      'exSpecial',
      cmpGE(char.mindscape, 4, dm.m4.exSpecial_assist_crit_)
    )
  ),
  registerBuff(
    'm4_assistSkill_crit_',
    ownBuff.combat.crit_.addWithSkillType(
      'assistSkill',
      cmpGE(char.mindscape, 4, dm.m4.exSpecial_assist_crit_)
    )
  ),
  // The enemy's `OnBuffDamageBeingHit` checks for Burn, not for its attacker, so
  // it covers the squad. `OnBeingHit` lists only Burnice's own direct hits:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/BurniceAbility/Burnice_Talent_04.json#L112-L152
  // Whether a Fire Abloom or Luminize counts as Burn isn't verified (#406). #449
  // settled Abloom for `AbnormalDamage` filters only, and this one names Burn.
  // Burnice's own Abloom keeps the ignore, and teammates get it on Burn alone,
  // which only Fire Agents deal.
  registerBuff(
    'm6_burn_fire_resIgn_',
    teamBuff.combat.resIgn_.fire.addWithDmgType('anomaly', m6_resIgn),
    undefined,
    undefined,
    false
  ),
  namedEntries(
    'm6_burn_fire_resIgn_',
    ownBuff.combat.resIgn_.fire.addWithDmgType('anomaly', m6_resIgn),
    notOwnBuff.combat.resIgn_.fire.addWithDmgType(
      'anomaly',
      cmpEq(
        target.char.attribute,
        'fire',
        cmpNE(tagVal('damageType2'), 'abloom', m6_resIgn)
      )
    )
  ),
  registerBuff('m6_fire_resIgn_', m6_fire_resIgn_, undefined, undefined, false)
)
export default sheet
