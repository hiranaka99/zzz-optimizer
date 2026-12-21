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
  // ZZZ 3.4 text, whose numbers come in the same order:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1531.json#L1690
  // The RES ignore and duration match the runtime values in the game data:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/AbilityConfigTemplateTb.json#L16781-L16785
  m1: {
    /** Extra Adrenaline restored on entering the battlefield */
    adrenaline: data_gen.mindscapeParams[0][0],
    /** Physical RES that Starlight - Billy's direct hits ignore */
    physical_resIgn_: data_gen.mindscapeParams[0][1],
    /** Duration of the RES ignore in seconds */
    duration: data_gen.mindscapeParams[0][2],
  },
} as const

export default dm
