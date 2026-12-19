import { getCharactersData } from './executors/gen-stats/src/characterData'
import { mappedStats } from './index'

// ZZZ 3.4, HakushinData c89ce79 character/1491.json:1569–1653, 1679.
it('maps the full Attack Cat’s Gaze multiplier at each Core level and its M2 addition', () => {
  const { coreParams, mindscapeParams } = getCharactersData().Sunna
  const { core, m2 } = mappedStats.char.Sunna
  const multipliers = [1.5, 1.75, 2, 2.25, 2.5, 2.75, 3]
  expect(coreParams[4]).toEqual(multipliers)
  expect(mindscapeParams[1][3]).toBe(2)
  expect(core.catsGazeAttack).toEqual(multipliers)
  expect(m2.catsGazeAttack).toBe(2)
})

it('maps the Anomaly multiplier, extra CRIT DMG and M2 addition separately', () => {
  const { coreParams, mindscapeParams } = getCharactersData().Sunna
  const { core, m2 } = mappedStats.char.Sunna
  const multipliers = [2.4, 2.8, 3.2, 3.6, 4, 4.4, 4.8]
  const critDmg = [0.8, 0.9, 1, 1.2, 1.3, 1.4, 1.5]
  expect(coreParams[5]).toEqual(multipliers)
  expect(coreParams[6]).toEqual(critDmg)
  expect(mindscapeParams[1][4]).toBe(3)
  expect(core.catsGazeAnomaly).toEqual(multipliers)
  expect(core.catsGazeCritDmg_).toEqual(critDmg)
  expect(m2.catsGazeAnomaly).toBe(3)
})

// HakushinData c89ce79 character/1491.json:1703. Slot 3 is DMG reduction.
it('maps Focused Creation! duration, personal CRIT DMG scaling and Cat’s Gaze bonus', () => {
  expect(getCharactersData().Sunna.mindscapeParams[5]).toEqual([
    8, 0.0003, 1.05, 0.4, 0.5,
  ])
  expect(mappedStats.char.Sunna.m6).toEqual({
    duration: 8,
    crit_dmg_per_atk_: 0.0003,
    max_crit_dmg_: 1.05,
    catsGazeDmg_: 0.5,
  })
})
