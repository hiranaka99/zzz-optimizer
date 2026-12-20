import { getCharStat } from '../../../char'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = getCharStat('Kafka')

export default {
  ability: {
    shockExtension: data_gen.abilityParams[0],
  },
} as const
