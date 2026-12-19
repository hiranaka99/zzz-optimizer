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
