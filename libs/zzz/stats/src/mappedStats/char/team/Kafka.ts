import { team } from '../../../sharedParams_gen.json'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = team.Kafka

export default {
  ability: {
    shockExtension: data_gen.abilityParams[0],
  },
} as const
