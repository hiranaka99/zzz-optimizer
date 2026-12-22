import * as stats from '../../../../Data/Characters/NangongYu.json'
import type { AllStats } from '../../../allStats'

export const data_gen = stats as unknown as AllStats['char']['NangongYu']

const dm = {
  basic: {
    BasicAttackShootingStarStep:
      data_gen.skillParams['basic']['BasicAttackShootingStarStep'],
    BasicAttackAdorableExplosiveImpact:
      data_gen.skillParams['basic']['BasicAttackAdorableExplosiveImpact'],
  },
  dodge: {
    DodgeNaturalDancer: data_gen.skillParams['dodge']['DodgeNaturalDancer'],
    DashAttackSpinningMeteor:
      data_gen.skillParams['dodge']['DashAttackSpinningMeteor'],
    DodgeCounterAsteroidWaltz:
      data_gen.skillParams['dodge']['DodgeCounterAsteroidWaltz'],
  },
  special: {
    SpecialAttackTheWeightOfLove:
      data_gen.skillParams['special']['SpecialAttackTheWeightOfLove'],
    EXSpecialAttackTheUnbearableWeightOfLove:
      data_gen.skillParams['special'][
        'EXSpecialAttackTheUnbearableWeightOfLove'
      ],
  },
  chain: {
    ChainAttackCometGravity:
      data_gen.skillParams['chain']['ChainAttackCometGravity'],
    UltimateMeteorShower: data_gen.skillParams['chain']['UltimateMeteorShower'],
  },
  assist: {
    QuickAssistEmergencySave:
      data_gen.skillParams['assist']['QuickAssistEmergencySave'],
    DefensiveAssistPerfectedChoreography:
      data_gen.skillParams['assist']['DefensiveAssistPerfectedChoreography'],
    AssistFollowUpImprovisedPerformance:
      data_gen.skillParams['assist']['AssistFollowUpImprovisedPerformance'],
  },
  // ZZZ 3.4, HakushinData c89ce79, character/1511.json. The parameters follow
  // the order of the numbers in the text, checked one by one.
  // Core Passive and Additional Ability:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1511.json#L1472
  // Mindscapes:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1511.json#L1582
  // Except for the per-attribute Abloom shares, the values the calculator needs
  // also match the runtime values in the game data:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/AbilityConfigTemplateTb.json#L16172-L16418
  core: {
    /** Anomaly Proficiency, by Core level */
    anomProf: data_gen.coreParams[0],
    /** Initial Anomaly Mastery above which the Impact bonus starts */
    anomMas_threshold: data_gen.coreParams[1][0],
    /** Impact per point of initial Anomaly Mastery over the threshold */
    impact_per_anomMas: data_gen.coreParams[2][0],
    /** Vibrato stacks gained per Abloom, Disorder or Attribute Anomaly */
    vibrato_stacksPerTrigger: data_gen.coreParams[3][0],
    vibrato_maxStacks: data_gen.coreParams[4][0],
    /**
     * Vibrato Abloom as a share of the original Attribute Anomaly DMG, before
     * stacks. The game uses one fixed multiplier for every attribute, and these
     * are that multiplier over each Anomaly's own. Physical is rounded.
     */
    vibrato_abloom: {
      ether: data_gen.coreParams[5][0],
      electric: data_gen.coreParams[6][0],
      fire: data_gen.coreParams[7][0],
      physical: data_gen.coreParams[8][0],
      ice: data_gen.coreParams[9][0],
      wind: data_gen.coreParams[10][0],
    },
    /**
     * The fixed multiplier behind `vibrato_abloom`. The generated data leaves it
     * out, so it comes from the runtime values (15111701):
     * https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/AbilityConfigTemplateTb.json#L16458-L16466
     */
    vibrato_abloom_mult: 4.5,
    /** Vibrato Abloom increase per stack, multiplying the base */
    vibrato_perStack: data_gen.coreParams[11][0],
    /** Nangong Yu's Anomaly Buildup Rate during the buff, by Core level */
    anomBuildup_: data_gen.coreParams[12],
    /** Nangong Yu's Daze increase during the buff, by Core level */
    dazeInc_: data_gen.coreParams[13],
    /** Squad DMG during the buff, by Core level */
    common_dmg_: data_gen.coreParams[14],
    /** Buff duration in seconds */
    duration: data_gen.coreParams[15][0],
    /** Downbeats restored per second in combat */
    downbeats_perSecond: data_gen.coreParams[16][0],
    /** Downbeats restored when the squad inflicts an Attribute Anomaly */
    downbeats_perAnomaly: data_gen.coreParams[17][0],
    /** Seconds between restores from an Attribute Anomaly */
    downbeats_anomalyCooldown: data_gen.coreParams[18][0],
    downbeats_max: data_gen.coreParams[19][0],
    /** Downbeats gained on entering the battlefield */
    downbeats_entry: data_gen.coreParams[20][0],
  },
  ability: {
    /** Squad Anomaly Buildup against a Stunned enemy */
    anomBuildup_: data_gen.abilityParams[0],
    /** Further Anomaly Buildup for Chain Attacks against a Stunned enemy */
    chain_anomBuildup_: data_gen.abilityParams[1],
    /** Dance Prowess stacks gained when the squad Stuns an enemy */
    danceProwess_stacks: data_gen.abilityParams[2],
    danceProwess_maxStacks: data_gen.abilityParams[3],
    /** Dance Prowess duration in seconds */
    danceProwess_duration: data_gen.abilityParams[4],
    /** Dance Prowess stacks consumed per Polarity Disorder */
    danceProwess_consumed: data_gen.abilityParams[5],
    /** Polarity Disorder DMG as a share of the original Disorder DMG */
    polarityDisorder: data_gen.abilityParams[6],
    /** Seconds the free EX Special Attack stays available */
    freeExSpecial_duration: data_gen.abilityParams[7],
    /** Seconds between free EX Special Attacks */
    freeExSpecial_cooldown: data_gen.abilityParams[8],
    /** Dance Prowess stacks consumed by Aria's Basic Attack: Perfect Pitch */
    danceProwess_consumedByAria: data_gen.abilityParams[9],
    /** Enemy Stun DMG Multiplier while suffering Misstep */
    misstep_stun_: data_gen.abilityParams[10],
    /** Seconds Misstep adds to the Stun duration */
    misstep_stunExtension: data_gen.abilityParams[11],
  },
  // Ether Veil: Delusion Reprise, from Ultimate: Meteor Shower. The generated
  // data leaves out both numbers, so they come from the text:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1511.json#L1014
  // They match the runtime values (15111301):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/AbilityConfigTemplateTb.json#L16325-L16328
  etherVeil: {
    /** Flat squad ATK */
    atk: 50,
    /** Duration in seconds */
    duration: 30,
  },
  m1: {
    /** Enemy All-Attribute DMG RES reduction */
    resRed_: data_gen.mindscapeParams[0][0],
    /** Debuff duration in seconds */
    duration: data_gen.mindscapeParams[0][1],
    /** Investigation Zone cooldown of the Downbeat restore, in seconds */
    downbeats_cooldown: data_gen.mindscapeParams[0][2],
  },
  m2: {
    /** Added to `core.vibrato_perStack`, not a replacement */
    vibrato_perStack: data_gen.mindscapeParams[1][0],
    /** Added to `ability.misstep_stun_`, not a replacement */
    misstep_stun_: data_gen.mindscapeParams[1][1],
    /** Chain Attack Polarity Disorder DMG as a share of the original Disorder DMG */
    polarityDisorder: data_gen.mindscapeParams[1][2],
  },
  m4: {
    anomProf: data_gen.mindscapeParams[3][0],
    /** Anomaly Buildup of Basic Attack: Adorable Explosive Impact */
    anomBuildup_: data_gen.mindscapeParams[3][1],
  },
  m6: {
    /** Daze increase of Nangong Yu's attacks */
    dazeInc_: data_gen.mindscapeParams[5][0],
    /** Vibrato: Modified stacks gained per Abloom, Disorder or Attribute Anomaly */
    vibrato_stacksPerTrigger: data_gen.mindscapeParams[5][1],
    /** Vibrato: Modified stacks from the EX Special or Adorable Explosive Impact */
    vibrato_stacksPerHeavyAttack: data_gen.mindscapeParams[5][2],
    /** Vibrato: Modified stacks from the Ultimate */
    vibrato_stacksPerUltimate: data_gen.mindscapeParams[5][3],
    vibrato_maxStacks: data_gen.mindscapeParams[5][4],
    /** Vibrato: Modified Abloom shares, see `core.vibrato_abloom` */
    vibrato_abloom: {
      ether: data_gen.mindscapeParams[5][5],
      electric: data_gen.mindscapeParams[5][6],
      fire: data_gen.mindscapeParams[5][7],
      physical: data_gen.mindscapeParams[5][8],
      ice: data_gen.mindscapeParams[5][9],
      wind: data_gen.mindscapeParams[5][10],
    },
    /**
     * The fixed multiplier behind `vibrato_abloom`. The generated data leaves it
     * out, so it comes from the runtime values (15111404):
     * https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/AbilityConfigTemplateTb.json#L16415
     */
    vibrato_abloom_mult: 5,
    /** Vibrato: Modified Abloom increase per stack, multiplying the base */
    vibrato_perStack: data_gen.mindscapeParams[5][11],
  },
} as const

export default dm
