import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import type { CharacterDatum } from './char'
import { getCharacterMeta } from './characterMeta'
import { getCharactersData } from './executors/gen-stats/src/characterData'

const shipped = objKeyMap(
  allCharacterKeys,
  (key): CharacterDatum =>
    JSON.parse(
      readFileSync(join(__dirname, `../Data/Characters/${key}.json`), 'utf8')
    )
)
const mapped = {} as Record<CharacterKey, Groups>
beforeAll(async () => {
  for (const key of allCharacterKeys)
    mapped[key] = (await import(`./mappedStats/char/maps/${key}.ts`)).default
})

type Groups = Record<string, Record<string, readonly unknown[]>>

it('keeps every roster identity and filter field aligned with the combat tables', () => {
  for (const key of allCharacterKeys) {
    const { id, rarity, attribute, specialty, faction } = shipped[key]
    expect(getCharacterMeta(key), key).toEqual({
      id,
      rarity,
      attribute,
      specialty,
      faction,
    })
  }
})

it('ships the generated stats', () => {
  expect(shipped).toEqual(getCharactersData())
})

it('maps every generated skill, with its hits', () => {
  const missing = allCharacterKeys.flatMap((agent) =>
    Object.entries(shipped[agent].skillParams).flatMap(([group, skills]) =>
      Object.entries(skills)
        .filter(([skill, params]) => {
          const mapping = mapped[agent][group]?.[skill]
          return !mapping || (params.length > 0 && !mapping.length)
        })
        .map(([skill]) => `${agent}.${group}.${skill}`)
    )
  )
  expect(missing).toEqual([])
})

it.each(allCharacterKeys)(
  'names every generated and mapped skill of %s',
  (key) => {
    const groups = [
      ...Object.values(shipped[key].skillParams),
      ...Object.values(mapped[key]),
    ]
    expect(groups.flatMap((group) => Object.keys(group))).not.toContain('')
  }
)
