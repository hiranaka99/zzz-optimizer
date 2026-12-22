import * as stats from '../../../../Data/Characters/Promeia.json'
import type { AllStats } from '../../../allStats'
import team from '../team/Promeia'

export const data_gen = stats as unknown as AllStats['char']['Promeia']

const dm = {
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
  m1: {
    /** Additional squad Abloom DEF ignore against Presumption of Guilt */
    abloom_defIgn_: data_gen.mindscapeParams[0][1],
  },
  m6: {
    /** All-Attribute RES ignore of Promeia's Attribute Anomaly and Disorder */
    resIgn_: data_gen.mindscapeParams[5][4],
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
} as const

export default dm
