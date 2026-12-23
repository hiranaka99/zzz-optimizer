import { mappedStats } from './index'

// ZZZ 3.4, HakushinData c89ce79 character/1091.json:1708–1792.
it('maps the Frostburn Anomaly Buildup bonus at every Core level', () => {
  expect(mappedStats.char.Miyabi.core.anomBuildup_).toEqual([
    0.14, 0.15, 0.16, 0.17, 0.18, 0.19, 0.2,
  ])
})
