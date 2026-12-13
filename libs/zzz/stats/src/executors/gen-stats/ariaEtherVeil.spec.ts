import { getCharactersDetailedJSONData } from '@genshin-optimizer/zzz/dm'
import { mappedStats } from '../../index'
import { getCharactersData } from './src/characterData'

// ZZZ 3.4: char_Aria_gen.json:138 and ZenlessData e3945772,
// FileCfg/AbilityConfigTemplateTb.json, entry 15011301.
it('generates and maps Delusion Reprise squad ATK and duration in seconds', () => {
  const expected = { atk: 50, duration: 30 }
  expect(getCharactersData().Aria.etherVeil).toEqual(expected)
  expect(mappedStats.char.Aria.etherVeil).toEqual(expected)
})

it.each([
  ['missing description', () => ''],
  [
    'changed recipients',
    (text: string) => text.replace('all squad members', 'Aria'),
  ],
  ['changed ATK', (text: string) => text.replace('50 ATK', '51 ATK')],
  ['changed duration', (text: string) => text.replace('30s', '31s')],
  [
    'changed reactivation',
    (text: string) => text.replace('first cancel', 'extend'),
  ],
  ['ambiguous description', (text: string) => text + text],
] as const)('rejects Ether Veil data drift (%s)', (_, change) => {
  const characters = structuredClone(getCharactersDetailedJSONData())
  const ultimate = characters.Aria.skills.Chain.Description.find(
    ({ Name, Desc }) => Name === 'Ultimate: 100% Energy' && Desc
  )!
  ultimate.Desc = change(ultimate.Desc!)
  expect(() => getCharactersData(characters)).toThrow(/Aria.*Ether Veil/)
})
