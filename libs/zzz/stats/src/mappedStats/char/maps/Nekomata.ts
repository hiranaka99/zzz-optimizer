import * as stats from '../../../../Data/Characters/Nekomata.json'
import type { AllStats } from '../../../allStats'

export const data_gen = stats as unknown as AllStats['char']['Nekomata']

const dm = {
  basic: {
    BasicAttackKittySlash:
      data_gen.skillParams['basic']['BasicAttackKittySlash'],
    BasicAttackCrimsonBlade:
      data_gen.skillParams['basic']['BasicAttackCrimsonBlade'],
  },
  dodge: {
    DodgeCantTouchMeow: data_gen.skillParams['dodge']['DodgeCantTouchMeow'],
    // Movement only (3.4 HakushinData c89ce79, character/1021.json:627–630).
    DodgeDisappearingTail:
      data_gen.skillParams['dodge']['DodgeDisappearingTail'],
    DashAttackOverHere: data_gen.skillParams['dodge']['DashAttackOverHere'],
    DodgeCounterPhantomClaws:
      data_gen.skillParams['dodge']['DodgeCounterPhantomClaws'],
    DodgeCounterFluffyPiercingClaw:
      data_gen.skillParams['dodge']['DodgeCounterFluffyPiercingClaw'],
  },
  special: {
    SpecialAttackSurpriseAttack:
      data_gen.skillParams['special']['SpecialAttackSurpriseAttack'],
    EXSpecialAttackSuperSurpriseAttack:
      data_gen.skillParams['special']['EXSpecialAttackSuperSurpriseAttack'],
  },
  chain: {
    ChainAttackClawSwipe: data_gen.skillParams['chain']['ChainAttackClawSwipe'],
    UltimateClawSmash: data_gen.skillParams['chain']['UltimateClawSmash'],
  },
  assist: {
    QuickAssistCatsPaw: data_gen.skillParams['assist']['QuickAssistCatsPaw'],
    DefensiveAssistDesperateDefense:
      data_gen.skillParams['assist']['DefensiveAssistDesperateDefense'],
    AssistFollowUpShadowStrike:
      data_gen.skillParams['assist']['AssistFollowUpShadowStrike'],
  },
  core: {
    common_dmg_: data_gen.coreParams[0],
    duration: data_gen.coreParams[1][0],
    // Super Mean Pawprint, 30% ATK at every Core Skill level
    pawprint_dmg: data_gen.coreParams[11][0],
  },
  ability: {
    exSpecial_dmg_: data_gen.abilityParams[0],
    stacks: data_gen.abilityParams[1],
  },
  potential: {
    crit_dmg_: data_gen.potentialParams[0],
  },
  m1: {
    physical_resIgn_: data_gen.mindscapeParams[0][0],
  },
  m2: {
    enerRegen_: data_gen.mindscapeParams[1][0],
  },
  m4: {
    crit_: data_gen.mindscapeParams[3][0],
    duration: data_gen.mindscapeParams[3][1],
    stacks: data_gen.mindscapeParams[3][2],
  },
  m6: {
    crit_dmg_: data_gen.mindscapeParams[5][0],
    stacks: data_gen.mindscapeParams[5][1],
  },
} as const

export default dm
