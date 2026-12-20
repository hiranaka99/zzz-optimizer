import { team } from '../../../sharedParams_gen.json'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = team.Burnice

export default {
  ability: {
    duration_extension: data_gen.abilityParams[1],
  },
} as const
