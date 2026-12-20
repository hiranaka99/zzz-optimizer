import { getCharStat } from '../../../char'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = getCharStat('Jane')

export default {
  core: {
    flinch_extend_duration: data_gen.coreParams[1][0],
  },
} as const
