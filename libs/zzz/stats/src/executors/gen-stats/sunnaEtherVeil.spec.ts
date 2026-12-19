import { getCharactersDetailedJSONData } from '@genshin-optimizer/zzz/dm'
import { mappedStats } from '../../index'
import { getCharactersData } from './src/characterData'

// ZZZ 3.4, HakushinData c89ce79 character/1491.json:705–706.
it('generates and maps Delusion Reprise from Special Photography Technique', () => {
  const expected = { atk: 50, duration: 40 }
  expect(getCharactersData().Sunna.etherVeil).toEqual(expected)
  expect(mappedStats.char.Sunna.etherVeil).toEqual(expected)
})

// HakushinData c89ce79 character/1491.json:1679, Sunna.json:215–217.
it('maps the first M2 parameter to the squad ATK increase', () => {
  expect(getCharactersData().Sunna.mindscapeParams[1][0]).toBe(0.1)
  expect(mappedStats.char.Sunna.m2.atk_).toBe(0.1)
})

it.each([
  ['missing description', () => ''],
  ['ambiguous description', (text: string) => text.repeat(2)],
  ['changed ATK', (text: string) => text.replace('50 ATK', '51 ATK')],
  ['changed duration', (text: string) => text.replace('40s', '41s')],
  ['changed reactivation', (text: string) => text.replace('cancel', 'extend')],
] as const)('rejects Sunna’s Ether Veil data drift (%s)', (_, change) => {
  const characters = structuredClone(getCharactersDetailedJSONData())
  const technique = characters.Sunna.skills.Special.Description.find(
    ({ Name, Desc }) =>
      Name === 'EX Special Attack: Special Photography Technique' && Desc
  )!
  technique.Desc = change(technique.Desc!)
  expect(() => getCharactersData(characters)).toThrow(/Sunna.*Ether Veil/)
})
