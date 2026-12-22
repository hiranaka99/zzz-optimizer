import { team } from '../../../sharedParams_gen.json'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = team.Promeia

export default {
  ability: {
    frostbiteExtension: data_gen.abilityParams[2],
  },
} as const
