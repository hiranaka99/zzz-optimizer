import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharStat } from '../../../char'

const key: CharacterKey = 'Sunna'
const data_gen = getCharStat(key)

const dm = {
  etherVeil: data_gen.etherVeil,
  // ZZZ 3.4, HakushinData c89ce79 character/1491.json:1569–1653.
  // coreParams[2] is the initial ATK threshold, not the flat ATK cap.
  core: {
    atk_: data_gen.coreParams[0],
    max_atk: data_gen.coreParams[1],
    duration: data_gen.angelicChordinationDuration,
    catsGazeAttack: data_gen.coreParams[4],
    catsGazeAnomaly: data_gen.coreParams[5],
    catsGazeCritDmg_: data_gen.coreParams[6],
  },
  // HakushinData c89ce79 character/1491.json:1654,1673,1679,1691.
  ability: {
    stun_: data_gen.abilityParams[0],
    duration: data_gen.abilityParams[1],
  },
  m1: {
    defRed_: data_gen.mindscapeParams[0][2],
    duration: data_gen.mindscapeParams[0][3],
    max_stacks: data_gen.mindscapeParams[0][4],
  },
  m2: {
    atk_: data_gen.mindscapeParams[1][0],
    catsGazeAttack: data_gen.mindscapeParams[1][3],
    catsGazeAnomaly: data_gen.mindscapeParams[1][4],
  },
  m4: {
    common_dmg_: data_gen.mindscapeParams[3][0],
    duration: data_gen.mindscapeParams[3][1],
  },
  // https://github.com/Genshin-Optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1491.json#L1703
  m6: {
    duration: data_gen.mindscapeParams[5][0],
    crit_dmg_per_atk_: data_gen.mindscapeParams[5][1],
    max_crit_dmg_: data_gen.mindscapeParams[5][2],
    catsGazeDmg_: data_gen.mindscapeParams[5][4],
  },
  basic: {
    BasicAttackMischiefMeteorHammer:
      data_gen.skillParams['basic']['BasicAttackMischiefMeteorHammer'],
    BasicAttackNaughtyCatSpotted:
      data_gen.skillParams['basic']['BasicAttackNaughtyCatSpotted'],
  },
  dodge: {
    DodgeCantHitMe: data_gen.skillParams['dodge']['DodgeCantHitMe'],
    DashAttackSkywardHammer:
      data_gen.skillParams['dodge']['DashAttackSkywardHammer'],
    DodgeCounterDelusionStrikeout:
      data_gen.skillParams['dodge']['DodgeCounterDelusionStrikeout'],
  },
  special: {
    SpecialAttackStarShooter:
      data_gen.skillParams['special']['SpecialAttackStarShooter'],
    EXSpecialAttackBubblegumBarrage:
      data_gen.skillParams['special']['EXSpecialAttackBubblegumBarrage'],
    EXSpecialAttackSpecialPhotographyTechnique:
      data_gen.skillParams['special'][
        'EXSpecialAttackSpecialPhotographyTechnique'
      ],
  },
  chain: {
    ChainAttackDontMessWithTheCat:
      data_gen.skillParams['chain']['ChainAttackDontMessWithTheCat'],
    UltimateSmashItAll: data_gen.skillParams['chain']['UltimateSmashItAll'],
  },
  assist: {
    QuickAssistSonicBeatdown:
      data_gen.skillParams['assist']['QuickAssistSonicBeatdown'],
    DefensiveAssistStageFright:
      data_gen.skillParams['assist']['DefensiveAssistStageFright'],
    AssistFollowUpJumpTraining:
      data_gen.skillParams['assist']['AssistFollowUpJumpTraining'],
  },
} as const

export default dm
