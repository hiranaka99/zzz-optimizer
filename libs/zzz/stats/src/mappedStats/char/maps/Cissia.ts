import * as stats from '../../../../Data/Characters/Cissia.json'
import type { AllStats } from '../../../allStats'

export const data_gen = stats as unknown as AllStats['char']['Cissia']

const dm = {
  basic: {
    BasicAttackTongueFlick:
      data_gen.skillParams['basic']['BasicAttackTongueFlick'],
    BasicAttackSerpentsKiss:
      data_gen.skillParams['basic']['BasicAttackSerpentsKiss'],
    CorrodeBone: data_gen.skillParams['basic']['CorrodeBone'],
  },
  dodge: {
    DodgeSlither: data_gen.skillParams['dodge']['DodgeSlither'],
    DashAttackBiteMark: data_gen.skillParams['dodge']['DashAttackBiteMark'],
    DodgeCounterBiteBack: data_gen.skillParams['dodge']['DodgeCounterBiteBack'],
  },
  special: {
    SpecialAttackBaredFangs:
      data_gen.skillParams['special']['SpecialAttackBaredFangs'],
    EXSpecialAttackVenomousBite:
      data_gen.skillParams['special']['EXSpecialAttackVenomousBite'],
  },
  chain: {
    ChainAttackGangOperation:
      data_gen.skillParams['chain']['ChainAttackGangOperation'],
    UltimateOphidiophobia:
      data_gen.skillParams['chain']['UltimateOphidiophobia'],
  },
  assist: {
    QuickAssistAlarmSystem:
      data_gen.skillParams['assist']['QuickAssistAlarmSystem'],
    DefensiveAssistExtraPrisonRations:
      data_gen.skillParams['assist']['DefensiveAssistExtraPrisonRations'],
    AssistFollowUpPartnersInCrime:
      data_gen.skillParams['assist']['AssistFollowUpPartnersInCrime'],
  },
  // ZZZ 3.4, HakushinData c89ce79, character/1521.json, Passive and Talent.
  // Parameter order checked against the Core, Additional Ability and
  // Mindscape text in the same file (spec hiranaka99/zzz-optimizer#389).
  core: {
    /** Venom gained on entering the battlefield */
    venom_entry: data_gen.coreParams[0][0],
    /** Investigation Zone cooldown of the entry gain, in seconds */
    venom_entryCooldown: data_gen.coreParams[1][0],
    venom_consumed: data_gen.coreParams[2][0],
    /** Seconds between Venom consumptions */
    venom_interval: data_gen.coreParams[3][0],
    /** Squad Electric DEF ignore before Energy Regen, by Core level */
    defIgn_: data_gen.coreParams[4],
    /** Initial Energy Regen above which the DEF ignore rises */
    enerRegen_threshold: data_gen.coreParams[5][0],
    enerRegen_step: data_gen.coreParams[6][0],
    /** DEF ignore per step of initial Energy Regen, by Core level */
    defIgn_per_step: data_gen.coreParams[7],
    /** Cap of the total DEF ignore, by Core level */
    max_defIgn_: data_gen.coreParams[8],
    /** Seconds the DEF ignore lasts after Venom is depleted */
    duration: data_gen.coreParams[9][0],
    /** Corrode Bone's extra DMG as a multiple of ATK, by Core level */
    corrodeBone_atk: data_gen.coreParams[10],
    /** Electric Agents in the squad for the lower Daze bonus */
    daze_count1: data_gen.coreParams[11][0],
    /** Electric Agents in the squad for the higher Daze bonus */
    daze_count2: data_gen.coreParams[12][0],
    /** Corrode Bone Daze increase with `daze_count1` Electric Agents */
    dazeInc1_: data_gen.coreParams[13][0],
    /** Corrode Bone Daze increase with `daze_count2` or more Electric Agents */
    dazeInc2_: data_gen.coreParams[14][0],
  },
  ability: {
    /** Squad CRIT DMG */
    crit_dmg_: data_gen.abilityParams[0],
    /** Additional CRIT DMG for Cissia */
    self_crit_dmg_: data_gen.abilityParams[1],
    /** Seconds the CRIT DMG lasts after Venom is depleted */
    duration: data_gen.abilityParams[2],
  },
  m1: {
    venom_entry: data_gen.mindscapeParams[0][0],
    /** Multiplier on the Core Passive's DEF ignore */
    defIgn_mult: data_gen.mindscapeParams[0][1],
    /** Squad Electric RES ignore */
    electric_resIgn_: data_gen.mindscapeParams[0][2],
    /** Additional Electric RES ignore for Corrode Bone */
    corrodeBone_electric_resIgn_: data_gen.mindscapeParams[0][3],
  },
  m2: {
    venom: data_gen.mindscapeParams[1][0],
    serpentsKiss_dmg_: data_gen.mindscapeParams[1][1],
  },
} as const

export default dm
