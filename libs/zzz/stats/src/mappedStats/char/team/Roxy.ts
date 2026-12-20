import { team } from '../../../sharedParams_gen.json'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = team.Roxy

export default {
  ability: {
    windsweptDuration: data_gen.abilityParams[8],
  },
} as const
