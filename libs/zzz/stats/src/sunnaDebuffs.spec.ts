import { getCharactersData } from './executors/gen-stats/src/characterData'
import { mappedStats } from './index'

// ZZZ 3.4, HakushinData c89ce79 character/1491.json:1654,1673,1691.
// M1 starts with two Energy-related parameters before the DEF reduction.
it('maps Sunna’s enemy debuffs and post-Ultimate bonus with their durations', () => {
  const { abilityParams, mindscapeParams } = getCharactersData().Sunna
  expect(abilityParams).toEqual([0.3, 40, 15, 180])
  expect(mindscapeParams[0]).toEqual([15, 180, 0.07, 40, 3])
  expect(mindscapeParams[3]).toEqual([0.18, 60])

  const { ability, m1, m4 } = mappedStats.char.Sunna
  expect(ability).toMatchObject({ stun_: 0.3, duration: 40 })
  expect(m1).toMatchObject({ defRed_: 0.07, duration: 40, max_stacks: 3 })
  expect(m4).toMatchObject({ common_dmg_: 0.18, duration: 60 })
})
