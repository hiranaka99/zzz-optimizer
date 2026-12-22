import { getCharactersData } from './executors/gen-stats/src/characterData'
import { allStats, mappedStats } from './index'

// ZZZ 3.4, HakushinData c89ce79, character/1261.json:2121-2170. Lv. 5 writes its
// percent sign outside the color tag, which used to generate 25 (#547).
const lethalDance = [0, 0, 0.1, 0.15, 0.2, 0.25, 0.3]

it('gives Lethal Dance’s Assault CRIT DMG at each Potential level', () => {
  expect(getCharactersData().Jane.potentialParams).toEqual([lethalDance])
  expect(allStats.char.Jane.potentialParams).toEqual([lethalDance])
  expect(mappedStats.char.Jane.potential.assault_crit_dmg_).toEqual(lethalDance)
})
