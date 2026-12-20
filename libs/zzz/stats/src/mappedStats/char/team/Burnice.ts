import { getCharStat } from '../../../char'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = getCharStat('Burnice')

export default {
  ability: {
    duration_extension: data_gen.abilityParams[1],
  },
} as const
