import { getCharStat } from '../../../char'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = getCharStat('Rina')

export default {
  ability: {
    shocked_duration: data_gen.abilityParams[0],
  },
} as const
