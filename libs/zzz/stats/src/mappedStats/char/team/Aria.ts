import { getCharStat } from '../../../char'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = getCharStat('Aria')

export default {
  core: {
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
  m1: {
    abloomCrit_: data_gen.mindscapeParams[0][1],
    abloomCritDmg_: data_gen.mindscapeParams[0][2],
    masteryThreshold: data_gen.mindscapeParams[0][3],
    critPerMastery_: data_gen.mindscapeParams[0][4],
  },
} as const
