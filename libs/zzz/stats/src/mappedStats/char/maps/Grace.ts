import * as stats from '../../../../Data/Characters/Grace.json'
import type { AllStats } from '../../../allStats'

export const data_gen = stats as unknown as AllStats['char']['Grace']

const dm = {
  basic: {
    BasicAttackHighPressureSpike:
      data_gen.skillParams['basic']['BasicAttackHighPressureSpike'],
  },
  dodge: {
    DodgeSafetyRegulation:
      data_gen.skillParams['dodge']['DodgeSafetyRegulation'],
    DashAttackQuickInspection:
      data_gen.skillParams['dodge']['DashAttackQuickInspection'],
    DodgeCounterViolationPenalty:
      data_gen.skillParams['dodge']['DodgeCounterViolationPenalty'],
  },
  special: {
    SpecialAttackObstructionRemoval:
      data_gen.skillParams['special']['SpecialAttackObstructionRemoval'],
    EXSpecialAttackSuperchargedObstructionRemoval:
      data_gen.skillParams['special'][
        'EXSpecialAttackSuperchargedObstructionRemoval'
      ],
    Pulse: data_gen.skillParams['special']['Pulse'],
    SpecialAttackObstructionRemovalCycle:
      data_gen.skillParams['special']['SpecialAttackObstructionRemovalCycle'],
    VortexClusterGrenadeBaseMultiplier:
      data_gen.skillParams['special']['VortexClusterGrenadeBaseMultiplier'],
    PulseGrenadeMultiplier:
      data_gen.skillParams['special']['PulseGrenadeMultiplier'],
  },
  chain: {
    ChainAttackCollaborativeConstruction:
      data_gen.skillParams['chain']['ChainAttackCollaborativeConstruction'],
    UltimateDemolitionBlastBeware:
      data_gen.skillParams['chain']['UltimateDemolitionBlastBeware'],
  },
  assist: {
    QuickAssistIncidentManagement:
      data_gen.skillParams['assist']['QuickAssistIncidentManagement'],
    EvasiveAssistRapidRiskResponse:
      data_gen.skillParams['assist']['EvasiveAssistRapidRiskResponse'],
    AssistFollowUpCounterVoltNeedle:
      data_gen.skillParams['assist']['AssistFollowUpCounterVoltNeedle'],
  },
  core: {
    stacks_gained: data_gen.coreParams[0][0],
    max_stacks: data_gen.coreParams[1][0],
    electric_anomBuildup_: data_gen.coreParams[2],
  },
  ability: {
    shock_dmg_: data_gen.abilityParams[0],
    stacks: data_gen.abilityParams[1],
  },
  potential: {
    electric_dmg_: data_gen.potentialParams[0],
    duration: data_gen.potentialParams[1][2],
  },
  m1: {
    energy: data_gen.mindscapeParams[0][0],
    max_energy: data_gen.mindscapeParams[0][1],
  },
  m2: {
    electric_resRed_: data_gen.mindscapeParams[1][0],
    electric_anomBuildupResRed_: data_gen.mindscapeParams[1][1],
    duration: data_gen.mindscapeParams[1][2],
  },
  m4: {
    stacks_gained: data_gen.mindscapeParams[3][0],
    max_stacks: data_gen.mindscapeParams[3][1],
    stacks_consumed: data_gen.mindscapeParams[3][2],
    enerGenRate_: data_gen.mindscapeParams[3][3],
  },
  m6: {
    mv_mult_: data_gen.mindscapeParams[5][0],
  },
} as const

export default dm
