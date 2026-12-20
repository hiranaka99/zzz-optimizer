import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { allWengineKeys } from '@genshin-optimizer/zzz/consts'
import { getWengineParams, getWengineStat } from './wengine'

it('ships each positional parameter indexed by phase, matching the source phase descriptions', () => {
  for (const key of allWengineKeys) {
    // Data/Wengine preserves the order of numbers in each HakushinData description.
    const { phase }: { phase: { params: number[] }[] } = JSON.parse(
      readFileSync(join(__dirname, '../Data/Wengine', `${key}.json`), 'utf8')
    )
    const params = getWengineParams(key)
    expect(getWengineStat(key).phaseParams, key).toBe(params)
    expect(
      params.map((row) => row[0]),
      key
    ).toEqual(phase[0].params.map(() => -1))
    phase.forEach(({ params: expected }, index) => {
      expect(
        params.map((row) => row[index + 1]),
        key
      ).toEqual(expected)
    })
  }
})
