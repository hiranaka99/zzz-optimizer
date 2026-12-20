import { team } from '../../../sharedParams_gen.json'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = team.Remielle

export default {
  core: {
    maxVoidflares: data_gen.coreParams[3][0],
  },
  m1: {
    luminize_resIgn_: data_gen.mindscapeParams[0][2],
  },
} as const
