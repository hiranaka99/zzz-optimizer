import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import type { AllStats } from './allStats'
import { bangboo } from './bangbooStat_gen.json'

const bangboos = bangboo as unknown as AllStats['bangboo']

export function getBangbooStat(key: BangbooKey) {
  return bangboos[key]
}
