import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharStat } from '../../../char'

const key: CharacterKey = 'Aria'
const data_gen = getCharStat(key)

const dm = {
  fandomPower: data_gen.fandomPower,
  core: {
    anomProf: data_gen.coreParams[0],
    abloom: {
      ether: data_gen.coreParams[1],
      electric: data_gen.coreParams[2],
      fire: data_gen.coreParams[3],
      physical: data_gen.coreParams[4],
      ice: data_gen.coreParams[5],
      wind: data_gen.coreParams[6],
    },
    masteryDivisor: data_gen.coreParams[7],
    stunnedAbloomBonus: data_gen.coreParams[8],
  },
  // 3.4 char_Aria_gen.json:265 and ZenlessData e394577
  // FileCfg/AbilityConfigTemplateTb.json:16154–16161, AS_AddedDamageRatio_Ether.
  m6: { ether_dmg_: data_gen.mindscapeParams[5][2] },
  etherVeil: data_gen.etherVeil,
  m1: {
    ether_anomBuildupResIgn_: data_gen.mindscapeParams[0][0],
  },
  ability: {
    corruptionExtension: data_gen.abilityParams[2],
  },
  basic: {
    BasicAttackSweetMelody:
      data_gen.skillParams['basic']['BasicAttackSweetMelody'],
    BasicAttackPerfectPitch:
      data_gen.skillParams['basic']['BasicAttackPerfectPitch'],
  },
  dodge: {
    DodgeOnBeatPrecision: data_gen.skillParams['dodge']['DodgeOnBeatPrecision'],
    DashAttackSilkySmoothCombo:
      data_gen.skillParams['dodge']['DashAttackSilkySmoothCombo'],
    DodgeCounterSlideShiftVariation:
      data_gen.skillParams['dodge']['DodgeCounterSlideShiftVariation'],
  },
  special: {
    SpecialAttackFullSugarElectronica:
      data_gen.skillParams['special']['SpecialAttackFullSugarElectronica'],
    SpecialAttackFullSugarElectronicaNoIce:
      data_gen.skillParams['special']['SpecialAttackFullSugarElectronicaNoIce'],
    EXSpecialAttackFallIntoDelusion:
      data_gen.skillParams['special']['EXSpecialAttackFallIntoDelusion'],
    EXSpecialAttackInstantlyHooked:
      data_gen.skillParams['special']['EXSpecialAttackInstantlyHooked'],
  },
  chain: {
    ChainAttackDreamCollab:
      data_gen.skillParams['chain']['ChainAttackDreamCollab'],
    Ultimate100Energy: data_gen.skillParams['chain']['Ultimate100Energy'],
  },
  assist: {
    QuickAssistShatterFantasy:
      data_gen.skillParams['assist']['QuickAssistShatterFantasy'],
    DefensiveAssistClutchSave:
      data_gen.skillParams['assist']['DefensiveAssistClutchSave'],
    AssistFollowUpEncoreSong:
      data_gen.skillParams['assist']['AssistFollowUpEncoreSong'],
  },
} as const

export default dm
