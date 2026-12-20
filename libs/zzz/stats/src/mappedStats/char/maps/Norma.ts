import * as stats from '../../../../Data/Characters/Norma.json'
import type { AllStats } from '../../../allStats'

export const data_gen = stats as unknown as AllStats['char']['Norma']

const dm = {
  basic: {
    BasicAttackEngineeringInsurance:
      data_gen.skillParams['basic']['BasicAttackEngineeringInsurance'],
    BasicAttackHatTrick: data_gen.skillParams['basic']['BasicAttackHatTrick'],
  },
  dodge: {
    DodgeDevelopmentProtocols:
      data_gen.skillParams['dodge']['DodgeDevelopmentProtocols'],
    DashAttackDeadlineRush:
      data_gen.skillParams['dodge']['DashAttackDeadlineRush'],
    DodgeCounterComplianceTesting:
      data_gen.skillParams['dodge']['DodgeCounterComplianceTesting'],
  },
  special: {
    SpecialAttackThermalShutdown:
      data_gen.skillParams['special']['SpecialAttackThermalShutdown'],
    EXSpecialAttackEnNahBarrage:
      data_gen.skillParams['special']['EXSpecialAttackEnNahBarrage'],
    SpecialAttackTargetPractice:
      data_gen.skillParams['special']['SpecialAttackTargetPractice'],
    EXSpecialAttackExplosiveExperiment:
      data_gen.skillParams['special']['EXSpecialAttackExplosiveExperiment'],
  },
  chain: {
    ChainAttackImpactDrill:
      data_gen.skillParams['chain']['ChainAttackImpactDrill'],
    UltimateDoctrineOfSuperiorFirepower:
      data_gen.skillParams['chain']['UltimateDoctrineOfSuperiorFirepower'],
  },
  assist: {
    QuickAssistRoaringBackup:
      data_gen.skillParams['assist']['QuickAssistRoaringBackup'],
    DefensiveAssistTechnologicalBastion:
      data_gen.skillParams['assist']['DefensiveAssistTechnologicalBastion'],
    AssistFollowUpTechnologicalSuppression:
      data_gen.skillParams['assist']['AssistFollowUpTechnologicalSuppression'],
  },
  // ZZZ 3.4, HakushinData c89ce79, character/1571.json, Passive and Talent.
  // Parameter order verified against the Core, Additional Ability and
  // Mindscape text in char_Norma_gen.json (spec hiranaka99/zzz-optimizer#248).
  core: {
    /** Initial CRIT Rate above which the CRIT DMG bonus starts */
    crit_threshold: data_gen.coreParams[0][0],
    crit_step: data_gen.coreParams[1][0],
    /** CRIT DMG per step of initial CRIT Rate, by Core level */
    crit_dmg_: data_gen.coreParams[2],
    /** By Core level */
    max_crit_dmg_: data_gen.coreParams[3],
    /** Initial CRIT Rate above which the Daze bonus starts */
    daze_threshold: data_gen.coreParams[4][0],
    daze_step: data_gen.coreParams[5][0],
    /** Daze increase per step of initial CRIT Rate, by Core level */
    dazeInc_: data_gen.coreParams[6],
    /** By Core level */
    max_dazeInc_: data_gen.coreParams[7],
    sheerForce_step: data_gen.coreParams[8][0],
    /** Flat ATK per Sheer Force step */
    atk_per_sheerForce: data_gen.coreParams[9][0],
    max_atk: data_gen.coreParams[10][0],
    /** Preheated Chamber gained on entering the battlefield */
    preheatedChamber_entry: data_gen.coreParams[11][0],
    /** Investigation Zone cooldown of the entry gain, in seconds */
    preheatedChamber_entryCooldown: data_gen.coreParams[12][0],
    /** Preheated Chamber needed to replace a Quick Assist with a Chain Attack */
    preheatedChamber_threshold: data_gen.coreParams[13][0],
    preheatedChamber_consumed: data_gen.coreParams[14][0],
  },
  ability: {
    /** Tech Divide stacks applied per hit */
    stacksPerHit: data_gen.abilityParams[0],
    /** Enemy Stun DMG Multiplier per Tech Divide stack */
    stun_: data_gen.abilityParams[1],
    max_stacks: data_gen.abilityParams[2],
    /** Seconds between Tech Divide stacks */
    stackInterval: data_gen.abilityParams[3],
    /** Seconds added to the Stun duration */
    stunExtension: data_gen.abilityParams[4],
    /** En-Nah Barrage flat ATK: atk + atkPerLevel × level, up to max_atk */
    atk: data_gen.abilityParams[5],
    atkPerLevel: data_gen.abilityParams[6],
    max_atk: data_gen.abilityParams[7],
    /** Squad DMG while En-Nah Barrage is active */
    common_dmg_: data_gen.abilityParams[8],
  },
  m1: {
    /** Missile bay duration in seconds */
    missileBayDuration: data_gen.mindscapeParams[0][0],
    /** Enemy All-Attribute DMG RES reduction after a warhead hit */
    resRed_: data_gen.mindscapeParams[0][1],
    duration: data_gen.mindscapeParams[0][2],
  },
  m2: {
    /** Enemy Stun DMG Multiplier per Tech Divide stack */
    stun_: data_gen.mindscapeParams[1][0],
    energy: data_gen.mindscapeParams[1][1],
    energyCooldown: data_gen.mindscapeParams[1][2],
  },
  m4: {
    decibels: data_gen.mindscapeParams[3][0],
  },
  m6: {
    /** Missile bombardment duration in seconds */
    duration: data_gen.mindscapeParams[5][0],
    /** Seconds between missiles */
    interval: data_gen.mindscapeParams[5][1],
    /** Missile DMG as a multiple of Norma's ATK */
    dmg: data_gen.mindscapeParams[5][2],
    cooldown: data_gen.mindscapeParams[5][3],
    /** Armor-Piercing Warhead Daze increase */
    ap_dazeInc_: data_gen.mindscapeParams[5][4],
    /** High-Explosive Warhead DMG increase */
    he_dmg_: data_gen.mindscapeParams[5][5],
  },
} as const

export default dm
