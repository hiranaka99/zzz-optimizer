import { getCharStat } from '../../../char'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = getCharStat('Promeia')

export default {
  ability: {
    frostbiteExtension: data_gen.abilityParams[2],
  },
} as const
