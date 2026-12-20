import { team } from '../../../sharedParams_gen.json'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = team.Phoenix

export default {
  m2: {
    burnDurationInc: data_gen.mindscapeParams[1][0],
  },
} as const
