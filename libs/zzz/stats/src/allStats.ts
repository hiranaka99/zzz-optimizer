import { char, disc } from './allStat_gen.json'
import { bangboo } from './bangbooStat_gen.json'
// Make sure these are type-only imports/exports.
// Importing the executor is quite costly.
import type { AllStats } from './executors/gen-stats/executor'
import { wengine } from './wengineStat_gen.json'

const allStats = {
  disc,
  char,
  wengine,
  bangboo,
} as unknown as AllStats

export type { AllStats }
export { allStats }
