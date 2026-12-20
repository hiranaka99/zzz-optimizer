import { team } from '../../../sharedParams_gen.json'

// Team formulas need these parameters before any individual sheet loads.
const data_gen = team.Sunna

export default {
  core: {
    catsGazeAttack: data_gen.coreParams[4],
    catsGazeAnomaly: data_gen.coreParams[5],
    catsGazeCritDmg_: data_gen.coreParams[6],
  },
  m2: {
    catsGazeAttack: data_gen.mindscapeParams[1][3],
    catsGazeAnomaly: data_gen.mindscapeParams[1][4],
  },
  m6: {
    catsGazeDmg_: data_gen.mindscapeParams[5][4],
  },
} as const
