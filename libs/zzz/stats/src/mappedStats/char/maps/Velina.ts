import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharStat } from '../../../char'

const key: CharacterKey = 'Velina'
const data_gen = getCharStat(key)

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
  },
  // Generated parameters follow description order. The configured overrides
  // set the runtime values (15611301, 15611101 and 15611102).
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L17522-L17748
  ability: {
    windAnomaly_dmg_: data_gen.abilityParams[0], // AS_WindBuffDamageRatio
    sweepingDaze_: data_gen.abilityParams[3], // AS_AddedBreakStunRatio
    sweepingBuildup_: data_gen.abilityParams[4], // AS_AddedAccumulationRatio
  },
  m1: {
    sweepingDaze_: data_gen.mindscapeParams[0][0], // AS_AddedBreakStunRatio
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
} as const

export default dm
