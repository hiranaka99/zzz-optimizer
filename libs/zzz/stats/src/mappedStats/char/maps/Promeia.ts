import * as stats from '../../../../Data/Characters/Promeia.json'
import type { AllStats } from '../../../allStats'
import team from '../team/Promeia'

export const data_gen = stats as unknown as AllStats['char']['Promeia']

const dm = {
  // ZZZ 3.4, HakushinData c89ce79, character/1541.json. The parameters follow
  // the order of the numbers in the text, checked one by one.
  // Core Passive:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1541.json#L1623
  // Mindscapes:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1541.json#L1733
  // They match the runtime values in the game data.
  // Core Passive and M2 (15411001 and 15411102):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/AbilityConfigTemplateTb.json#L17008-L17064
  // M6 (15411104):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/AbilityConfigTemplateTb.json#L17085-L17091
  // Merciless Judgment Abloom at each Core Skill level (15411201 to 15411207):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/AbilityConfigTemplateTb.json#L17103-L17235
  // Additional Ability and M1 (15411301):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/AbilityConfigTemplateTb.json#L17236-L17254
  core: {
    /** Initial Anomaly Mastery above which the AP and squad Abloom bonuses start */
    anomMas_threshold: data_gen.coreParams[0][0],
    /** AP per point of initial Anomaly Mastery over the threshold */
    anomProf_per_anomMas: data_gen.coreParams[1][0],
    /** Squad Abloom DMG per point of initial Anomaly Mastery over the threshold */
    abloom_buff_per_anomMas: data_gen.coreParams[2][0],
    /** Multiplier of the Merciless Judgment Abloom, by Core Skill level */
    mercilessJudgment_anom_mv_mult_: data_gen.coreParams[14],
  },
  ability: {
    ...team.ability,
    /** Ice Anomaly Buildup Rate after an EX Special Attack */
    ice_anomBuildup_: data_gen.abilityParams[0],
    /** Seconds the Buildup Rate lasts */
    anomBuildup_duration: data_gen.abilityParams[1],
    /** Squad Abloom DEF ignore against Presumption of Guilt */
    abloom_defIgn_: data_gen.abilityParams[3],
    /** Seconds Presumption of Guilt lasts */
    guilt_duration: data_gen.abilityParams[4],
  },
  basic: {
    BasicAttackSweepingEdge:
      data_gen.skillParams['basic']['BasicAttackSweepingEdge'],
    BasicAttackWhirlingBlade:
      data_gen.skillParams['basic']['BasicAttackWhirlingBlade'],
    BoundAbsolution: data_gen.skillParams['basic']['BoundAbsolution'],
  },
  dodge: {
    DodgeVeiledStep: data_gen.skillParams['dodge']['DodgeVeiledStep'],
    DashAttackGrimReap: data_gen.skillParams['dodge']['DashAttackGrimReap'],
    DodgeCounterSoaringBat:
      data_gen.skillParams['dodge']['DodgeCounterSoaringBat'],
  },
  special: {
    SpecialAttackExecutionColdFlash:
      data_gen.skillParams['special']['SpecialAttackExecutionColdFlash'],
    EXSpecialAttackExecutionGlacialDeath:
      data_gen.skillParams['special']['EXSpecialAttackExecutionGlacialDeath'],
    EXSpecialAttackExecutionShroudedInShadow:
      data_gen.skillParams['special'][
        'EXSpecialAttackExecutionShroudedInShadow'
      ],
    SpecialAttackExecutionDescendingFrost:
      data_gen.skillParams['special']['SpecialAttackExecutionDescendingFrost'],
    SpecialAttackExecutionLayeredFrost:
      data_gen.skillParams['special']['SpecialAttackExecutionLayeredFrost'],
    EXSpecialAttackExecutionMercilessJudgment:
      data_gen.skillParams['special'][
        'EXSpecialAttackExecutionMercilessJudgment'
      ],
  },
  chain: {
    ChainAttackHangingJudgment:
      data_gen.skillParams['chain']['ChainAttackHangingJudgment'],
    UltimateGlaciatingImpalement:
      data_gen.skillParams['chain']['UltimateGlaciatingImpalement'],
  },
  assist: {
    QuickAssistAmbushingStrike:
      data_gen.skillParams['assist']['QuickAssistAmbushingStrike'],
    DefensiveAssistInjunction:
      data_gen.skillParams['assist']['DefensiveAssistInjunction'],
    AssistFollowUpInterceptingStrike:
      data_gen.skillParams['assist']['AssistFollowUpInterceptingStrike'],
  },
  m1: {
    /** Additional squad Abloom DEF ignore against Presumption of Guilt */
    abloom_defIgn_: data_gen.mindscapeParams[0][1],
  },
  m2: {
    anomProf: data_gen.mindscapeParams[1][0],
    /** Added to the Merciless Judgment Abloom's multiplier */
    mercilessJudgment_anom_mv_mult_: data_gen.mindscapeParams[1][1],
  },
  m6: {
    /** Multiplier of the extra Abloom */
    abloom_anom_mv_mult_: data_gen.mindscapeParams[5][0],
    /** All-Attribute RES ignore of Promeia's Attribute Anomaly and Disorder */
    resIgn_: data_gen.mindscapeParams[5][4],
  },
} as const

export default dm
