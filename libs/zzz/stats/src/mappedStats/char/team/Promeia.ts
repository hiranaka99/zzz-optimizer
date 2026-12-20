import { team } from '../../../sharedParams_gen.json'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = team.Promeia

export default {
  conversionThreshold: data_gen.coreParams[0][0],
  ability: {
    frostbiteExtension: data_gen.abilityParams[2],
  },
} as const
