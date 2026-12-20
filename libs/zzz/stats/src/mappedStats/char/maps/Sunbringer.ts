import * as stats from '../../../../Data/Characters/Sunbringer.json'
import type { AllStats } from '../../../allStats'

export const data_gen = stats as unknown as AllStats['char']['Sunbringer']

const dm = {
  basic: {
    BasicAttackThornbreak:
      data_gen.skillParams['basic']['BasicAttackThornbreak'],
    BasicAttackFlagbearer:
      data_gen.skillParams['basic']['BasicAttackFlagbearer'],
    BasicAttackFlagbearerGatheringBlades:
      data_gen.skillParams['basic']['BasicAttackFlagbearerGatheringBlades'],
    BasicAttackHurledLight:
      data_gen.skillParams['basic']['BasicAttackHurledLight'],
  },
  dodge: {
    DodgePhaseCollapse: data_gen.skillParams['dodge']['DodgePhaseCollapse'],
    DashAttackVoidCleave: data_gen.skillParams['dodge']['DashAttackVoidCleave'],
    DodgeCounterRisingEmbers:
      data_gen.skillParams['dodge']['DodgeCounterRisingEmbers'],
    DodgeSpatialReconstruction:
      data_gen.skillParams['dodge']['DodgeSpatialReconstruction'],
    DashAttackRealityReversal:
      data_gen.skillParams['dodge']['DashAttackRealityReversal'],
    DodgeExpedition: data_gen.skillParams['dodge']['DodgeExpedition'],
    DashAttackExpeditionShadowrealmAssault:
      data_gen.skillParams['dodge']['DashAttackExpeditionShadowrealmAssault'],
    DodgeCounterFrostflameEdge:
      data_gen.skillParams['dodge']['DodgeCounterFrostflameEdge'],
    SwitchControlUnitedAsOne:
      data_gen.skillParams['dodge']['SwitchControlUnitedAsOne'],
  },
  special: {
    SpecialAttackNightburn:
      data_gen.skillParams['special']['SpecialAttackNightburn'],
    EXSpecialAttackNightburnDawnrise:
      data_gen.skillParams['special']['EXSpecialAttackNightburnDawnrise'],
    EXSpecialAttackNightburnDawnriseModified:
      data_gen.skillParams['special'][
        'EXSpecialAttackNightburnDawnriseModified'
      ],
    EXSpecialAttackNightburnEternalDarknesssDemise:
      data_gen.skillParams['special'][
        'EXSpecialAttackNightburnEternalDarknesssDemise'
      ],
    SpecialAttackKindledLight:
      data_gen.skillParams['special']['SpecialAttackKindledLight'],
    EXSpecialAttackKindledLightFadingDarkness:
      data_gen.skillParams['special'][
        'EXSpecialAttackKindledLightFadingDarkness'
      ],
    EXSpecialAttackKindledLightFadingDarknessModified:
      data_gen.skillParams['special'][
        'EXSpecialAttackKindledLightFadingDarknessModified'
      ],
    EXSpecialAttackKindledLightTorchOfEternalDay:
      data_gen.skillParams['special'][
        'EXSpecialAttackKindledLightTorchOfEternalDay'
      ],
  },
  chain: {
    ChainAttackADreamForAll:
      data_gen.skillParams['chain']['ChainAttackADreamForAll'],
    UltimateFaceTheRoadAheadTogether:
      data_gen.skillParams['chain']['UltimateFaceTheRoadAheadTogether'],
    ChainAttackInTheNameOfSunbringer:
      data_gen.skillParams['chain']['ChainAttackInTheNameOfSunbringer'],
    UltimateThisWishShallReshapeTheWorld:
      data_gen.skillParams['chain']['UltimateThisWishShallReshapeTheWorld'],
  },
  assist: {
    QuickAssistFearlessAid:
      data_gen.skillParams['assist']['QuickAssistFearlessAid'],
    AssistFollowUpUnfalteringZeal:
      data_gen.skillParams['assist']['AssistFollowUpUnfalteringZeal'],
    QuickAssistBladesPath:
      data_gen.skillParams['assist']['QuickAssistBladesPath'],
    AssistFollowUpUnwaveringDevotion:
      data_gen.skillParams['assist']['AssistFollowUpUnwaveringDevotion'],
    DefensiveAssistVowOfProtection:
      data_gen.skillParams['assist']['DefensiveAssistVowOfProtection'],
    CounterAssistBastionOfHope:
      data_gen.skillParams['assist']['CounterAssistBastionOfHope'],
    AssistFollowUpLighthouseInTheSky:
      data_gen.skillParams['assist']['AssistFollowUpLighthouseInTheSky'],
  },
  core: {
    gashStacks: data_gen.coreParams[0][0],
    maimPerGash: data_gen.coreParams[1][0],
    crit_threshold: data_gen.coreParams[2][0],
    initial_crit_dmg_: data_gen.coreParams[3][0],
    initial_crit_: data_gen.coreParams[4][0],
    sharpness: data_gen.coreParams[5][0],
    cooldown: data_gen.coreParams[6][0],
    crit_: data_gen.coreParams[7],
    defIgn_: data_gen.coreParams[8],
    duration: data_gen.coreParams[9][0],
    defensiveAssist_dazeInc_: data_gen.coreParams[10][0],
    assistFollowUp_gashBuildup_: data_gen.coreParams[11][0],
    assistFollowUp_dmg_: data_gen.coreParams[12][0],
    wishfirePerGash: data_gen.coreParams[13][0],
    maxWishfire: data_gen.coreParams[14][0],
    wishfireThreshold: data_gen.coreParams[15][0],
    wishfireConsumed: data_gen.coreParams[16][0],
    quickAssistWishfireConsumed: data_gen.coreParams[17][0],
    quickAssistCooldown: data_gen.coreParams[18][0],
    embermark_skill_: data_gen.coreParams[19][0],
    embermark_maim_: data_gen.coreParams[20][0],
    emberburstInstances: data_gen.coreParams[21][0],
  },
  ability: {
    laceration_dmg_: data_gen.abilityParams[0],
    duration: data_gen.abilityParams[1],
  },
  m1: {
    wishfire: data_gen.mindscapeParams[0][0],
    cooldown: data_gen.mindscapeParams[0][1],
    wishfireOnDefeat: data_gen.mindscapeParams[0][2],
    defeatCooldown: data_gen.mindscapeParams[0][3],
    gashBuildup_: data_gen.mindscapeParams[0][4],
    fire_resIgn_: data_gen.mindscapeParams[0][5],
  },
  m2: {
    embermark_: data_gen.mindscapeParams[1][0],
    embermark_bonus_: data_gen.mindscapeParams[1][1],
    decibels: data_gen.mindscapeParams[1][2],
    max_decibels: data_gen.mindscapeParams[1][3],
  },
  m4: {
    common_dmg_: data_gen.mindscapeParams[3][0],
    decibels: data_gen.mindscapeParams[3][1],
    cooldown: data_gen.mindscapeParams[3][2],
    embermark_bonus_: data_gen.mindscapeParams[3][3],
    cooldownAfter: data_gen.mindscapeParams[3][4],
  },
  m6: {
    defIgn_: data_gen.mindscapeParams[5][0],
    preparations: data_gen.mindscapeParams[5][1],
    cooldown: data_gen.mindscapeParams[5][2],
    embermark_: data_gen.mindscapeParams[5][3],
  },
} as const

export default dm
