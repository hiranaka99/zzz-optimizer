import * as stats from '../../../../Data/Characters/Sigrid.json'
import type { AllStats } from '../../../allStats'

export const data_gen = stats as unknown as AllStats['char']['Sigrid']

const dm = {
  tempered: { dmg_: data_gen.skillBonuses.tempered },
  successfulBlock: { dazeInc_: data_gen.skillBonuses.successfulBlock },
  basic: {
    BasicAttackFrostTippedSpear:
      data_gen.skillParams['basic']['BasicAttackFrostTippedSpear'],
    BasicAttackConvergingSpear:
      data_gen.skillParams['basic']['BasicAttackConvergingSpear'],
    BasicAttackConvergingSpear1stStage:
      data_gen.skillParams['basic']['BasicAttackConvergingSpear1stStage'],
    BasicAttackConvergingSpear2ndStage:
      data_gen.skillParams['basic']['BasicAttackConvergingSpear2ndStage'],
    BasicAttackConvergingSpear3rdStage:
      data_gen.skillParams['basic']['BasicAttackConvergingSpear3rdStage'],
  },
  dodge: {
    DodgeCloudstep: data_gen.skillParams['dodge']['DodgeCloudstep'],
    DashAttackWindchase: data_gen.skillParams['dodge']['DashAttackWindchase'],
    DodgeCounterCounterthrust:
      data_gen.skillParams['dodge']['DodgeCounterCounterthrust'],
  },
  special: {
    SpecialAttackFrostflower:
      data_gen.skillParams['special']['SpecialAttackFrostflower'],
    EXSpecialAttackScatteredJade:
      data_gen.skillParams['special']['EXSpecialAttackScatteredJade'],
    EXSpecialAttackShatteredJade:
      data_gen.skillParams['special']['EXSpecialAttackShatteredJade'],
  },
  chain: {
    ChainAttackEncroachingIce:
      data_gen.skillParams['chain']['ChainAttackEncroachingIce'],
    UltimateFrozenHeavens:
      data_gen.skillParams['chain']['UltimateFrozenHeavens'],
  },
  assist: {
    QuickAssistIronSentinel:
      data_gen.skillParams['assist']['QuickAssistIronSentinel'],
    DefensiveAssistDauntlessCold:
      data_gen.skillParams['assist']['DefensiveAssistDauntlessCold'],
    AssistFollowUpDevouringFrost:
      data_gen.skillParams['assist']['AssistFollowUpDevouringFrost'],
  },
  // ZZZ 3.4, HakushinData c89ce79, character/1591.json, Core and Talent.
  // Extracted parameter order verified in hiranaka99/zzz-optimizer#157.
  core: {
    stanceDurations: [
      data_gen.coreParams[5][0],
      data_gen.coreParams[6][0],
      data_gen.coreParams[7][0],
    ],
    crit_: data_gen.coreParams[9],
    duration: data_gen.coreParams[10][0],
    extension: data_gen.coreParams[11][0],
    maxDuration: data_gen.coreParams[12][0],
    stunned_mult_: data_gen.coreParams[13][0],
  },
  additional: {
    atk: data_gen.abilityParams[0],
    atkPerLevel: data_gen.abilityParams[1],
    maxAtk: data_gen.abilityParams[2],
    contamination_common_dmg_: data_gen.abilityParams[3],
  },
  m1: {
    overflow_addlMult_: data_gen.mindscapeParams[0][1],
    atk_: data_gen.mindscapeParams[0][2],
  },
  m2: {
    pen_: data_gen.mindscapeParams[1][0],
    stanceExtension: data_gen.mindscapeParams[1][1],
  },
  m4: {
    common_dmg_: data_gen.mindscapeParams[3][0],
  },
  m6: {
    stage1_addlMult_: data_gen.mindscapeParams[5][0],
    stage2_addlMult_: data_gen.mindscapeParams[5][1],
    stage3_addlMult_: data_gen.mindscapeParams[5][2],
  },
} as const

export default dm
