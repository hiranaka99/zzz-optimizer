import * as stats from '../../../../Data/Characters/Kafka.json'
import type { AllStats } from '../../../allStats'
import team from '../team/Kafka'

export const data_gen = stats as unknown as AllStats['char']['Kafka']

const dm = {
  basic: {
    BasicAttackTorture: data_gen.skillParams['basic']['BasicAttackTorture'],
    BasicAttackDiscordantEcho:
      data_gen.skillParams['basic']['BasicAttackDiscordantEcho'],
  },
  dodge: {
    DodgeShadowPursuit: data_gen.skillParams['dodge']['DodgeShadowPursuit'],
    DashAttackPlunder: data_gen.skillParams['dodge']['DashAttackPlunder'],
    DodgeCounterEphemeral:
      data_gen.skillParams['dodge']['DodgeCounterEphemeral'],
  },
  special: {
    SpecialAttackNocturneHunt:
      data_gen.skillParams['special']['SpecialAttackNocturneHunt'],
    SpecialAttackNocturneHuntDelirium:
      data_gen.skillParams['special']['SpecialAttackNocturneHuntDelirium'],
    EXSpecialAttackNocturneHuntRecitative:
      data_gen.skillParams['special']['EXSpecialAttackNocturneHuntRecitative'],
    EXSpecialAttackNocturneHuntAria:
      data_gen.skillParams['special']['EXSpecialAttackNocturneHuntAria'],
  },
  chain: {
    ChainAttackMoonlightConcerto:
      data_gen.skillParams['chain']['ChainAttackMoonlightConcerto'],
    UltimateRequiemForYesterday:
      data_gen.skillParams['chain']['UltimateRequiemForYesterday'],
  },
  assist: {
    QuickAssistCaress: data_gen.skillParams['assist']['QuickAssistCaress'],
    DefensiveAssistDominance:
      data_gen.skillParams['assist']['DefensiveAssistDominance'],
    AssistFollowUpMonologue:
      data_gen.skillParams['assist']['AssistFollowUpMonologue'],
  },
  core: {
    anomProf: data_gen.coreParams[0],
    improvisedPerformanceGained: data_gen.coreParams[1][0],
    improvisedPerformanceMax: data_gen.coreParams[2][0],
    lightningSurge_disorder_: data_gen.coreParams[3][0],
    lightningSurge_anomProf_: data_gen.coreParams[4],
    cooldown: data_gen.coreParams[5][0],
    bounces: data_gen.coreParams[6][0],
    bounceReduction_: data_gen.coreParams[7][0],
    disorder_stun_mult_: data_gen.coreParams[8],
    // coreParams[9-12] are junk scraped from the `{CAL:0.18+1,100,2}%` text
  },
  ability: {
    ...team.ability,
    shockMaxDuration: data_gen.abilityParams[1],
    initial_enerRegen: data_gen.abilityParams[2],
    anomMas: data_gen.abilityParams[3],
    enerRegenStep: data_gen.abilityParams[4],
    max_anomMas: data_gen.abilityParams[5],
    duration: data_gen.abilityParams[6],
  },
  m1: {
    disorder_dmg_: data_gen.mindscapeParams[0][0],
    lightningSurge_resIgn_: data_gen.mindscapeParams[0][1],
    energy: data_gen.mindscapeParams[0][2],
  },
  m2: {
    anomProf: data_gen.mindscapeParams[1][0],
    common_dmg_: data_gen.mindscapeParams[1][1],
    duration: data_gen.mindscapeParams[1][2],
  },
  m4: {
    lightningSurge_disorder_: data_gen.mindscapeParams[3][0],
  },
  m6: {
    exSpecialUses: data_gen.mindscapeParams[5][0],
    recitative_defIgn_: data_gen.mindscapeParams[5][1],
    discountedUses: data_gen.mindscapeParams[5][2],
    energyCost_: data_gen.mindscapeParams[5][3],
    recitative_anomBuildup_: data_gen.mindscapeParams[5][4],
  },
} as const

export default dm
