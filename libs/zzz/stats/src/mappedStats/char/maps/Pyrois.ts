import * as stats from '../../../../Data/Characters/Pyrois.json'
import type { AllStats } from '../../../allStats'

export const data_gen = stats as unknown as AllStats['char']['Pyrois']

const dm = {
  basic: {
    BasicAttackEmberglow: data_gen.skillParams['basic']['BasicAttackEmberglow'],
    BasicAttackCelestialLight:
      data_gen.skillParams['basic']['BasicAttackCelestialLight'],
  },
  dodge: {
    DodgeTwilight: data_gen.skillParams['dodge']['DodgeTwilight'],
    DashAttackSunrise: data_gen.skillParams['dodge']['DashAttackSunrise'],
    DodgeCounterFirstLight:
      data_gen.skillParams['dodge']['DodgeCounterFirstLight'],
  },
  special: {
    SpecialAttackFadingRays:
      data_gen.skillParams['special']['SpecialAttackFadingRays'],
    EXSpecialAttackSunsHalo:
      data_gen.skillParams['special']['EXSpecialAttackSunsHalo'],
    SpecialAttackAssaultDirective:
      data_gen.skillParams['special']['SpecialAttackAssaultDirective'],
    '': data_gen.skillParams['special'][''],
  },
  chain: {
    ChainAttackCeremonialMarch:
      data_gen.skillParams['chain']['ChainAttackCeremonialMarch'],
    UltimateTotalAnnihilation:
      data_gen.skillParams['chain']['UltimateTotalAnnihilation'],
    UltimateTriumphantReturn:
      data_gen.skillParams['chain']['UltimateTriumphantReturn'],
    UltimateUnboundSwordstorm:
      data_gen.skillParams['chain']['UltimateUnboundSwordstorm'],
    UltimateEternalImprisonment:
      data_gen.skillParams['chain']['UltimateEternalImprisonment'],
  },
  assist: {
    QuickAssistDuskguard:
      data_gen.skillParams['assist']['QuickAssistDuskguard'],
    DefensiveAssistIronhideBehemoth:
      data_gen.skillParams['assist']['DefensiveAssistIronhideBehemoth'],
    AssistFollowUpReturnToDaylight:
      data_gen.skillParams['assist']['AssistFollowUpReturnToDaylight'],
  },
  core: {
    mirage_ult_crit_dmg_: data_gen.coreParams[5],
    sunflare_enerRegen_: data_gen.coreParams[8],
    sunflare_common_dmg_: data_gen.coreParams[9],
    contamination_addlMult_: data_gen.coreParams[12],
    totalize_addlMult_: data_gen.coreParams[13],
  },
  ability: {
    crit_dmg_: data_gen.abilityParams[0],
  },
  m1: {
    crit_: data_gen.mindscapeParams[0][2],
  },
  m4: {
    shield_: data_gen.mindscapeParams[3][0],
    dazeInc_: data_gen.mindscapeParams[3][2],
  },
  m6: {
    stacksFromContamination: data_gen.mindscapeParams[5][0],
    maxRadiantEdge: data_gen.mindscapeParams[5][1],
    stacksFromSwordstorm: data_gen.mindscapeParams[5][3],
    radiantEdgeCost: data_gen.mindscapeParams[5][5],
    radiantEdge_addlMult_: data_gen.mindscapeParams[5][6],
    contamination_addlMult_: data_gen.mindscapeParams[5][9],
  },
} as const

export default dm
