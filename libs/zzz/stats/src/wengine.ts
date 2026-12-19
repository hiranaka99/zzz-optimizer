import { clamp, transposeArray } from '@genshin-optimizer/common/util'
import { allWengineKeys, type WengineKey } from '@genshin-optimizer/zzz/consts'
import type { AllStats } from './allStats'
import { wengine } from './wengineStat_gen.json'

const wengines = wengine as unknown as AllStats['wengine']

export function getWengineStat(wKey: WengineKey) {
  return wengines[wKey]
}

// ZZZ 3.4 HakushinData weapon/14156.json, Level.Rate and Stars.StarRate.
const levelRates = [
  0, 1568, 3136, 4705, 6273, 7841, 9409, 10977, 12545, 14114, 15682, 17250,
  18818, 20386, 21954, 23523, 25091, 26659, 28227, 29795, 31363, 32932, 34500,
  36068, 37636, 39204, 40772, 42341, 43909, 45477, 47045, 48613, 50181, 51750,
  53318, 54886, 56454, 58022, 59590, 61159, 62727, 64295, 65863, 67431, 68999,
  70568, 72136, 73704, 75272, 76840, 78408, 79977, 81545, 83113, 84681, 86249,
  87817, 89386, 90954, 92522, 94090,
] as const

// Keep growth in integer units until the final division. Base ATK is floored
// before ATK% applies: https://github.com/hiranaka99/zzz-optimizer/issues/289#issuecomment-7866370158
export function getWengineBaseStat(
  key: WengineKey,
  level: number,
  modification: number
) {
  const { base_statkey, base_statvalue } = getWengineStat(key)
  const rate = 10000 + levelRates[level] + 8922 * modification
  const value = (base_statvalue * rate) / 10000
  return base_statkey === 'atk' ? Math.floor(value) : value
}

export function getWengineStats(
  wk: WengineKey,
  level: number,
  wenginePhase: number,
  wengineAscension?: number
) {
  const { base_statkey, second_statkey, second_statvalue } = getWengineStat(wk)
  const ascension = wengineAscension ?? clamp(Math.floor(level / 10), 0, 5) //TODO: Remove clamp once we can get wengine from characters for optimize
  const stats: Record<string, number> = {
    [base_statkey]: getWengineBaseStat(wk, level, ascension),
    [second_statkey]: second_statvalue * (1 + 0.3 * ascension),
    wenginePhase,
    wengineIndex: allWengineKeys.indexOf(wk),
  }

  return stats
}

export function getWengineParams(wk: WengineKey) {
  const { phase } = getWengineStat(wk)
  return transposeArray(phase.map((singlePhase) => singlePhase.params)).map(
    (params) => [-1, ...params]
  )
}
