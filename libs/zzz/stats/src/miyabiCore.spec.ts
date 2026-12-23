import { mappedStats } from './index'

// ZZZ 3.4, 14% to 20% by Core Passive level:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1091.json#L1708-L1792
it('maps the Frostburn Anomaly Buildup bonus at every Core level', () => {
  expect(mappedStats.char.Miyabi.core.anomBuildup_).toEqual([
    0.14, 0.15, 0.16, 0.17, 0.18, 0.19, 0.2,
  ])
})
