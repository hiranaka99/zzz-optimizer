import { team } from '../../../sharedParams_gen.json'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = team.Jane

export default {
  core: {
    flinch_extend_duration: data_gen.coreParams[1][0],
  },
} as const
