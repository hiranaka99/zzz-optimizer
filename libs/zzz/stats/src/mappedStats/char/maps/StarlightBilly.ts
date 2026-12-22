import * as stats from '../../../../Data/Characters/StarlightBilly.json'
import type { AllStats } from '../../../allStats'

export const data_gen = stats as unknown as AllStats['char']['StarlightBilly']

const dm = {
  basic: {
    BasicAttackKnightsTechnique:
      data_gen.skillParams['basic']['BasicAttackKnightsTechnique'],
    BasicAttackFullThrottleStarlight:
      data_gen.skillParams['basic']['BasicAttackFullThrottleStarlight'],
  },
  dodge: {
    DodgeCloseCall: data_gen.skillParams['dodge']['DodgeCloseCall'],
    DodgeThroughTheGalaxy:
      data_gen.skillParams['dodge']['DodgeThroughTheGalaxy'],
    DashAttackStarlightRetribution:
      data_gen.skillParams['dodge']['DashAttackStarlightRetribution'],
    DodgeCounterDuelKing: data_gen.skillParams['dodge']['DodgeCounterDuelKing'],
    DodgeCounterAfterfireSpin:
      data_gen.skillParams['dodge']['DodgeCounterAfterfireSpin'],
  },
  special: {
    SpecialAttackDriveSuppression:
      data_gen.skillParams['special']['SpecialAttackDriveSuppression'],
    SpecialAttackRunWild:
      data_gen.skillParams['special']['SpecialAttackRunWild'],
    EXSpecialAttackCoolWheelie:
      data_gen.skillParams['special']['EXSpecialAttackCoolWheelie'],
    EXSpecialAttackHighTractionWheels:
      data_gen.skillParams['special']['EXSpecialAttackHighTractionWheels'],
    EXSpecialAttackRockingFootwork:
      data_gen.skillParams['special']['EXSpecialAttackRockingFootwork'],
  },
  chain: {
    ChainAttackKnightsSwagger:
      data_gen.skillParams['chain']['ChainAttackKnightsSwagger'],
    UltimateStarlightKnightFlyingKick:
      data_gen.skillParams['chain']['UltimateStarlightKnightFlyingKick'],
  },
  assist: {
    QuickAssistStarlightPowerOfBonds:
      data_gen.skillParams['assist']['QuickAssistStarlightPowerOfBonds'],
    DefensiveAssistHerosEntrance:
      data_gen.skillParams['assist']['DefensiveAssistHerosEntrance'],
    AssistFollowUpVillainsExit:
      data_gen.skillParams['assist']['AssistFollowUpVillainsExit'],
  },
  // ZZZ 3.4, HakushinData c89ce79, character/1531.json. The parameters follow
  // the order of the numbers in the text, checked one by one.
  // Core Passive and Additional Ability:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1531.json#L1580
  // Mindscapes:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1531.json#L1690
  // The values the calculator needs also match the runtime values in the game
  // data, which name each one:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/AbilityConfigTemplateTb.json#L16781-L17008
  // The other Core Passive values aren't calculated. The HP to Sheer Force
  // conversion comes from the rule all Rupture Agents share.
  core: {
    /** CRIT DMG after Special Attack: Drive Suppression, by Core level */
    crit_dmg_: data_gen.coreParams[5],
    /** CRIT DMG duration in seconds */
    duration: data_gen.coreParams[6][0],
  },
  ability: {
    /** Starlight stacks gained per skill use */
    starlight_stacksPerUse: data_gen.abilityParams[0],
    /** Starlight duration in seconds */
    starlight_duration: data_gen.abilityParams[1],
    starlight_maxStacks: data_gen.abilityParams[2],
    /** DMG Bonus per Starlight stack */
    starlight_dmg_: data_gen.abilityParams[3],
  },
  m1: {
    /** Extra Adrenaline restored on entering the battlefield */
    adrenaline: data_gen.mindscapeParams[0][0],
    /** Physical RES that Starlight - Billy's direct hits ignore */
    physical_resIgn_: data_gen.mindscapeParams[0][1],
    /** Duration of the RES ignore in seconds */
    duration: data_gen.mindscapeParams[0][2],
  },
  m2: {
    /** DMG Bonus of Full-Throttle Starlight, Cool Wheelie and the Ultimate */
    dmg_: data_gen.mindscapeParams[1][0],
    /** CRIT DMG of a Cool Wheelie that consumed Turbocharged */
    turbocharged_crit_dmg_: data_gen.mindscapeParams[1][1],
    turbocharged_maxStacks: data_gen.mindscapeParams[1][2],
  },
  m4: {
    /** CRIT DMG per use of Special Attack: Drive Suppression */
    crit_dmg_: data_gen.mindscapeParams[3][0],
    maxStacks: data_gen.mindscapeParams[3][1],
    /** CRIT DMG duration in seconds */
    duration: data_gen.mindscapeParams[3][2],
  },
  m6: {
    /** Sheer DMG increase of the Ultimate and Full-Throttle Starlight */
    sheer_dmg_: data_gen.mindscapeParams[5][0],
    /** Brilliant Starlight stacks gained per hit that grants them */
    brilliantStarlight_stacksPerHit: data_gen.mindscapeParams[5][1],
    /** Brilliant Starlight stacks Starlight - Billy can hold */
    brilliantStarlight_maxStacks: data_gen.mindscapeParams[5][2],
    /** Most Brilliant Starlight stacks gained per skill use */
    brilliantStarlight_maxStacksPerUse: data_gen.mindscapeParams[5][3],
    /** Most stacks one Ultimate or Full-Throttle Starlight consumes */
    brilliantStarlight_maxConsumed: data_gen.mindscapeParams[5][4],
    /** Share of Sheer Force each consumed stack adds to the final hit */
    brilliantStarlight_addlMult_: data_gen.mindscapeParams[5][5],
  },
} as const

export default dm
