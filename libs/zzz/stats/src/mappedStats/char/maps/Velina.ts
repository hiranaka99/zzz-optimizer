import * as stats from '../../../../Data/Characters/Velina.json'
import type { AllStats } from '../../../allStats'

export const data_gen = stats as unknown as AllStats['char']['Velina']

const dm = {
  basic: {
    BasicAttackDancingFans:
      data_gen.skillParams['basic']['BasicAttackDancingFans'],
  },
  dodge: {
    DodgeWindwardSweep: data_gen.skillParams['dodge']['DodgeWindwardSweep'],
    DashAttackGaleStep: data_gen.skillParams['dodge']['DashAttackGaleStep'],
    DodgeCounterCloudrend:
      data_gen.skillParams['dodge']['DodgeCounterCloudrend'],
  },
  special: {
    SpecialAttackWindShearPurgingSurge:
      data_gen.skillParams['special']['SpecialAttackWindShearPurgingSurge'],
    EXSpecialAttackWindShearPurifyingRise:
      data_gen.skillParams['special']['EXSpecialAttackWindShearPurifyingRise'],
    EXSpecialAttackWindShearTripleDeathblow:
      data_gen.skillParams['special'][
        'EXSpecialAttackWindShearTripleDeathblow'
      ],
    EXSpecialAttackWindShearEyeOfTheStorm:
      data_gen.skillParams['special']['EXSpecialAttackWindShearEyeOfTheStorm'],
    // Wind [0] = 1561007, converted [1] = 1561020 (CNPRODWin3.4.0).
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AvatarSkillTemplateTb.json#L40392-L40421
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AvatarSkillTemplateTb.json#L40782-L40811
    SweepingCyclone: data_gen.skillParams['special']['SweepingCyclone'],
    CondensedCyclone: data_gen.skillParams['special']['CondensedCyclone'],
  },
  // Absent from HakushinData's skill descriptions. Row 1561022 is inferred
  // from the Special 12 Wind Flux capture, which matches 39.3% on both hits
  // (CRIT and non-CRIT). Other levels follow the 3.4 row's growth.
  // https://github.com/hiranaka99/zzz-optimizer/issues/277#issuecomment-7871704014
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/FileCfg/AvatarSkillTemplateTb.json#L40841-L40870
  lumifluxTint: {
    DamagePercentage: 0.195,
    DamagePercentageGrowth: 0.018,
    StunRatio: 0,
    StunRatioGrowth: 0,
    AttributeInfliction: 0,
  },
  chain: {
    ChainAttackThousandfoldSpiral:
      data_gen.skillParams['chain']['ChainAttackThousandfoldSpiral'],
    UltimateHeedTheTempest:
      data_gen.skillParams['chain']['UltimateHeedTheTempest'],
  },
  assist: {
    QuickAssistEmergencyProtocol:
      data_gen.skillParams['assist']['QuickAssistEmergencyProtocol'],
    DefensiveAssistJudiciousIntervention:
      data_gen.skillParams['assist']['DefensiveAssistJudiciousIntervention'],
    AssistFollowUpNegotiationTechniques:
      data_gen.skillParams['assist']['AssistFollowUpNegotiationTechniques'],
  },
  // CNPRODWin3.4.0 rev 21230404, Velina_UniqueSkill overrides 15611201–15611207.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L17598-L17729
  core: {
    initEnerRegen: data_gen.coreParams[0][0],
    enerRegenStep: data_gen.coreParams[1][0],
    common_dmg_: data_gen.coreParams[2][0],
    max_common_dmg_: data_gen.coreParams[3][0],
    anomMas: data_gen.coreParams[4][0],
    max_anomMas: data_gen.coreParams[5][0],
    windbiteMult_: data_gen.coreParams[14], // AS_Velina_CatalyzeDamagePercentage
    // AS_ResistDownValue is negative in the config, positive in the description.
    wind_anomBuildupResRed_: data_gen.coreParams[15][0],
    windResDuration: data_gen.coreParams[16][0],
    tint_anomBuildupResRed_: data_gen.coreParams[17][0],
    tintResDuration: data_gen.coreParams[18][0],
    condensedAbloom: data_gen.coreParams[20], // AS_Velina_SmallWind_AbloomDamageRatio
    sweepingAbloom: data_gen.coreParams[21], // AS_Velina_LargeWind_AbloomDamageRatio
  },
  // Generated parameters follow description order. The configured overrides
  // set the runtime values (15611301, 15611101 and 15611102).
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L17522-L17748
  ability: {
    windAnomaly_dmg_: data_gen.abilityParams[0], // AS_WindBuffDamageRatio
    ultimateAbloom: data_gen.abilityParams[1], // AS_SwitchInEx_AbloomDamageRatio
    anomBuildupResRed_: data_gen.abilityParams[2], // AS_ResistDownValue_MathSkill
    sweepingDaze_: data_gen.abilityParams[3], // AS_AddedBreakStunRatio
    sweepingBuildup_: data_gen.abilityParams[4], // AS_AddedAccumulationRatio
  },
  m1: {
    sweepingDaze_: data_gen.mindscapeParams[0][0], // AS_AddedBreakStunRatio
    vortex_resIgn_: data_gen.mindscapeParams[0][1], // AS_WindDamageResistIgnore
    // The third 20% is the Wind RES ignore, after Daze and Vortex RES ignore.
    windAnomaly_resIgn_: data_gen.mindscapeParams[0][2], // AS_WindDamageResistIgnore
  },
  m2: {
    windAnomaly_dmg_: data_gen.mindscapeParams[1][2], // AS_WindBuffDamageRatio_Add
  },
  // CNPRODWin3.4.0 (21230404), M4 → 15611103. These values override Talent_03's defaults.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AvatarTalentTemplateTb.json#L5995-L6005
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L17560-L17563
  m4: {
    atk_: data_gen.mindscapeParams[3][0],
    duration: data_gen.mindscapeParams[3][1],
  },
  // CNPRODWin3.4.0 rev 21230404, M6 -> 15611104. The first three
  // description parameters concern Windbite, ending with its cooldown.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AvatarTalentTemplateTb.json#L6030-L6041
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L17579-L17584
  m6: {
    wind_anomBuildup_: data_gen.mindscapeParams[5][3],
    windsweptPerSecond_: data_gen.mindscapeParams[5][4],
    maxWindswept_: data_gen.mindscapeParams[5][5],
  },
} as const

export default dm
