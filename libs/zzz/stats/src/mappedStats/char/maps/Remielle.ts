import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharStat } from '../../../char'

const key: CharacterKey = 'Remielle'
const data_gen = getCharStat(key)

const dm = {
  basic: {
    BasicAttackLeap: data_gen.skillParams['basic']['BasicAttackLeap'],
    BasicAttackSoloDance: data_gen.skillParams['basic']['BasicAttackSoloDance'],
    BasicAttackRainbowsEnd:
      data_gen.skillParams['basic']['BasicAttackRainbowsEnd'],
    BasicAttackFleetingGrace:
      data_gen.skillParams['basic']['BasicAttackFleetingGrace'],
  },
  dodge: {
    DodgeRetreatingLight: data_gen.skillParams['dodge']['DodgeRetreatingLight'],
    DashAttackKeenLight: data_gen.skillParams['dodge']['DashAttackKeenLight'],
    DodgeCounterMirroredShadow:
      data_gen.skillParams['dodge']['DodgeCounterMirroredShadow'],
  },
  special: {
    SpecialAttackSliverOfLight:
      data_gen.skillParams['special']['SpecialAttackSliverOfLight'],
    EXSpecialAttackOdeToDawn:
      data_gen.skillParams['special']['EXSpecialAttackOdeToDawn'],
    SpecialAttackOdeToDawnRadiantTurn:
      data_gen.skillParams['special']['SpecialAttackOdeToDawnRadiantTurn'],
  },
  chain: {
    ChainAttackInterwovenDanceSteps:
      data_gen.skillParams['chain']['ChainAttackInterwovenDanceSteps'],
    UltimateDazzlingCurtainCall:
      data_gen.skillParams['chain']['UltimateDazzlingCurtainCall'],
  },
  assist: {
    QuickAssistFeatherglowRebirth:
      data_gen.skillParams['assist']['QuickAssistFeatherglowRebirth'],
    DefensiveAssistFleetingLight:
      data_gen.skillParams['assist']['DefensiveAssistFleetingLight'],
    AssistFollowUpAwakeningGlimmer:
      data_gen.skillParams['assist']['AssistFollowUpAwakeningGlimmer'],
    AssistFlowerFeatherDance:
      data_gen.skillParams['assist']['AssistFlowerFeatherDance'],
  },
  core: {
    refringe_per_anomProf: data_gen.coreParams[0][0],
    refringe_anomalyAgents: data_gen.coreParams[1][0],
    refringe_anomalyAgents_bonus: data_gen.coreParams[2][0],
    maxVoidflares: data_gen.coreParams[3][0],
    /** By Core level */
    luminize_per_anomProf: data_gen.coreParams[4],
  },
  ability: {
    /** Anomaly-agent counts for the 3 tiers of `atk_` and `dazeInc_` */
    anomalyAgents: [
      data_gen.abilityParams[0],
      data_gen.abilityParams[1],
      data_gen.abilityParams[2],
    ],
    /** Squad ATK as a share of Remielle's initial ATK, by tier */
    atk_: [
      data_gen.abilityParams[3],
      data_gen.abilityParams[4],
      data_gen.abilityParams[5],
    ],
    max_atk: data_gen.abilityParams[6],
    /** Daze increase in Phase Flow, by tier */
    dazeInc_: [
      data_gen.abilityParams[7],
      data_gen.abilityParams[8],
      data_gen.abilityParams[9],
    ],
    /** Prismatic Anomaly Buildup Rate */
    anomBuildup_: data_gen.abilityParams[10],
    anomBuildup_duration: data_gen.abilityParams[11],
  },
  m1: {
    specialVoidflares: data_gen.mindscapeParams[0][0],
    investigationCooldown: data_gen.mindscapeParams[0][1],
    luminize_resIgn_: data_gen.mindscapeParams[0][2],
    decibels: data_gen.mindscapeParams[0][3],
    decibelsCooldown: data_gen.mindscapeParams[0][4],
    /** Other squad members' Attribute Anomaly DMG in Phase Flow */
    anomaly_dmg_: data_gen.mindscapeParams[0][5],
  },
  m2: {
    refringe_: data_gen.mindscapeParams[1][0],
    /** While Prismatic is active and for the listed duration after removal */
    defIgn_: data_gen.mindscapeParams[1][1],
    duration: data_gen.mindscapeParams[1][2],
  },
  m4: {
    luminize_mult_: data_gen.mindscapeParams[3][0],
    specialVoidflares: data_gen.mindscapeParams[3][1],
  },
  m6: {
    /** Luminize triggers for Rainbow's End and Fleeting Grace */
    luminizeTriggers: data_gen.mindscapeParams[5][0],
    specialVoidflares: data_gen.mindscapeParams[5][1],
    specialVoidflare_share_: data_gen.mindscapeParams[5][2],
  },

  /*
   * Numbers that no generated param carries: `luminize` and `radiantTurn`.
   * Each exists only as a `{CAL:…}` string in the skill description text
   * (`char_Remielle_gen.json`) and in `calcedParams` of
   * `libs/zzz/stats/Data/Characters/Remielle.json`, which nothing parses. The
   * source strings are quoted above each entry: search for them after a data
   * bump and re-check the numbers.
   *
   * Each is `base + perLevel × skill level` (a `LevelScaling`, read with
   * `atSkillLevel`), as a fraction: 1 is 100%. They sit in their own groups,
   * not in the skill groups above, which are read as hits.
   */
  luminize: {
    // Assist: Flower & Feather Dance. Description text: "If this skill lands a
    // hit, the <tooltip …>Luminize</tooltip> effect can be triggered after the
    // skill ends with a multiplier of
    // <ct color=#2BAD00>{CAL:200+AvatarSkillLevel(6)*10,1,2}%</ct>."
    // calcedParams.assist.AssistFlowerFeatherDance: "{CAL:200+assistLevel*10,1,2}%"
    /** By Assist level */
    flowerFeatherDance: { base: 2, perLevel: 0.1 },
    // Ultimate: Dazzling Curtain Call. Description text: "If the skill hits,
    // the <tooltip …>Luminize</tooltip> effect can be triggered after the skill
    // ends with a multiplier of
    // <ct color=#2BAD00>{CAL:210+AvatarSkillLevel(3)*10.5,1,2}%</ct>."
    // calcedParams.chain.UltimateDazzlingCurtainCall: "{CAL:210+chainLevel*10.5,1,2}%"
    /** By Chain Attack level */
    dazzlingCurtainCall: { base: 2.1, perLevel: 0.105 },
    // Basic Attack: Rainbow's End. Description text: "If the attack hits a
    // target, triggers the <tooltip …>Luminize</tooltip> effect after the skill
    // ends with a <ct color=#2BAD00>{CAL:100+AvatarSkillLevel(0)*5,1,2}%</ct>
    // multiplier."
    // calcedParams.basic.BasicAttackRainbowsEnd: "{CAL:100+basicLevel*5,1,2}%"
    /** By Basic Attack level */
    rainbowsEnd: { base: 1, perLevel: 0.05 },
    // Basic Attack: Fleeting Grace. Description text: "… with a
    // <ct color=#2BAD00>{CAL:200+AvatarSkillLevel(0)*10,1,2}%</ct> multiplier."
    // calcedParams.basic.BasicAttackFleetingGrace: "{CAL:200+basicLevel*10,1,2}%"
    /** By Basic Attack level */
    fleetingGrace: { base: 2, perLevel: 0.1 },
  },
  radiantTurn: {
    // Special Attack: Ode to Dawn - Radiant Turn. Description text: "Upon
    // entering the <ct color=#FFFFFF>Phase Flow</ct> state, Remielle increases
    // all squad members's DMG by
    // <ct color=#2BAD00>{CAL:0+AvatarSkillLevel(1)*1.5,1,2}%</ct> for 60s."
    // calcedParams.special.SpecialAttackOdeToDawnRadiantTurn:
    // "{CAL:0+specialLevel*1.5,1,2}%"
    /** Squad DMG for 60s from the latest Phase Flow entry, by Special Attack level */
    common_dmg_: { base: 0, perLevel: 0.015 },
  },
} as const

export default dm
