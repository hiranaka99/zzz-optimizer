import * as stats from '../../../../Data/Characters/Aria.json'
import type { AllStats } from '../../../allStats'
import team from '../team/Aria'

export const data_gen = stats as unknown as AllStats['char']['Aria']

const dm = {
  fandomPower: data_gen.fandomPower,
  core: {
    anomProf: data_gen.coreParams[0],
    ...team.core,
  },
  // 3.4 char_Aria_gen.json `mindscapes.6` and ZenlessData e394577
  // FileCfg/AbilityConfigTemplateTb.json:16154–16161, AS_AddedDamageRatio_Ether.
  m6: { ether_dmg_: data_gen.mindscapeParams[5][2] },
  etherVeil: data_gen.etherVeil,
  // 3.4 char_Aria_gen.json `mindscapes` 1 and 2, and ZenlessData e394577
  // FileCfg/AbilityConfigTemplateTb.json overrides 15011401 and 15011402.
  m1: {
    ether_anomBuildupResIgn_: data_gen.mindscapeParams[0][0],
    ...team.m1,
  },
  m2: {
    defIgn_: data_gen.mindscapeParams[1][0],
    momentDefIgn_: data_gen.mindscapeParams[1][1],
  },
  ability: {
    corruptionExtension: data_gen.abilityParams[2],
  },
  basic: {
    BasicAttackSweetMelody:
      data_gen.skillParams['basic']['BasicAttackSweetMelody'],
    BasicAttackPerfectPitch:
      data_gen.skillParams['basic']['BasicAttackPerfectPitch'],
  },
  dodge: {
    DodgeOnBeatPrecision: data_gen.skillParams['dodge']['DodgeOnBeatPrecision'],
    DashAttackSilkySmoothCombo:
      data_gen.skillParams['dodge']['DashAttackSilkySmoothCombo'],
    DodgeCounterSlideShiftVariation:
      data_gen.skillParams['dodge']['DodgeCounterSlideShiftVariation'],
  },
  special: {
    SpecialAttackFullSugarElectronica:
      data_gen.skillParams['special']['SpecialAttackFullSugarElectronica'],
    SpecialAttackFullSugarElectronicaNoIce:
      data_gen.skillParams['special']['SpecialAttackFullSugarElectronicaNoIce'],
    EXSpecialAttackFallIntoDelusion:
      data_gen.skillParams['special']['EXSpecialAttackFallIntoDelusion'],
    EXSpecialAttackInstantlyHooked:
      data_gen.skillParams['special']['EXSpecialAttackInstantlyHooked'],
  },
  chain: {
    ChainAttackDreamCollab:
      data_gen.skillParams['chain']['ChainAttackDreamCollab'],
    Ultimate100Energy: data_gen.skillParams['chain']['Ultimate100Energy'],
  },
  assist: {
    QuickAssistShatterFantasy:
      data_gen.skillParams['assist']['QuickAssistShatterFantasy'],
    DefensiveAssistClutchSave:
      data_gen.skillParams['assist']['DefensiveAssistClutchSave'],
    AssistFollowUpEncoreSong:
      data_gen.skillParams['assist']['AssistFollowUpEncoreSong'],
  },
} as const

export default dm
