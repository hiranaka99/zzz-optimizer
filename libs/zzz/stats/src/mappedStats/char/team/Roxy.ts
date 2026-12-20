import { getCharStat } from '../../../char'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = getCharStat('Roxy')

export default {
  ability: {
    windsweptDuration: data_gen.abilityParams[8],
  },
} as const
