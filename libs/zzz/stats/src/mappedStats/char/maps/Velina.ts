import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharStat } from '../../../char'

const key: CharacterKey = 'Velina'
const data_gen = getCharStat(key)

const dm = {
  basic: {
    BasicAttackDancingFans:
      data_gen.skillParams['basic']['BasicAttackDancingFans'],
  },
  dodge: {
    DodgeWindwardSweep: data_gen.skillParams['dodge']['DodgeWindwardSweep'],
    DashAttackGaleStep: data_gen.skillParams['dodge']['DashAttackGaleStep'],
    DodgeCounterCloudrend:
      data_gen.skillParams['dodge']['DodgeCounterCloudrend'],
  },
  special: {
    SpecialAttackWindShearPurgingSurge:
      data_gen.skillParams['special']['SpecialAttackWindShearPurgingSurge'],
    EXSpecialAttackWindShearPurifyingRise:
      data_gen.skillParams['special']['EXSpecialAttackWindShearPurifyingRise'],
    EXSpecialAttackWindShearTripleDeathblow:
      data_gen.skillParams['special'][
        'EXSpecialAttackWindShearTripleDeathblow'
      ],
    EXSpecialAttackWindShearEyeOfTheStorm:
      data_gen.skillParams['special']['EXSpecialAttackWindShearEyeOfTheStorm'],
    SweepingCyclone: data_gen.skillParams['special']['SweepingCyclone'],
    CondensedCyclone: data_gen.skillParams['special']['CondensedCyclone'],
  },
  chain: {
    ChainAttackThousandfoldSpiral:
      data_gen.skillParams['chain']['ChainAttackThousandfoldSpiral'],
    UltimateHeedTheTempest:
      data_gen.skillParams['chain']['UltimateHeedTheTempest'],
  },
  assist: {
    QuickAssistEmergencyProtocol:
      data_gen.skillParams['assist']['QuickAssistEmergencyProtocol'],
    DefensiveAssistJudiciousIntervention:
      data_gen.skillParams['assist']['DefensiveAssistJudiciousIntervention'],
    AssistFollowUpNegotiationTechniques:
      data_gen.skillParams['assist']['AssistFollowUpNegotiationTechniques'],
  },
  // CNPRODWin3.4.0 rev 21230404, M6 -> 15611104. The first three
  // description parameters concern Windbite, ending with its cooldown.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AvatarTalentTemplateTb.json#L6030-L6041
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L17579-L17584
  m6: {
    wind_anomBuildup_: data_gen.mindscapeParams[5][3],
    windsweptPerSecond_: data_gen.mindscapeParams[5][4],
    maxWindswept_: data_gen.mindscapeParams[5][5],
  },
} as const

export default dm
