import { getCharactersDetailedJSONData } from '@genshin-optimizer/zzz/dm'
import { getCharactersData } from './executors/gen-stats/src/characterData'
import { allStats, mappedStats } from './index'

// ZZZ 3.4, HakushinData c89ce79 character/1501.json (Perfect Pitch and
// Energetic Sound Waves). ZenlessData e394577 FileCfg/AbilityConfigTemplateTb
// overrides Aria_Talent_01 AS_AbnormalResistDelta_Ether to -0.10.
it('ships the Perfect Pitch stack values and maps the first M1 parameter', () => {
  const expected = { anomBuildup_: 0.1, maxStacks: 2 }
  const { Aria } = getCharactersData()
  expect(Aria.fandomPower).toEqual(expected)
  expect(allStats.char.Aria.fandomPower).toEqual(expected)
  expect(mappedStats.char.Aria.fandomPower).toEqual(expected)
  expect(mappedStats.char.Aria.m1.ether_anomBuildupResIgn_).toBe(0.1)
})

it.each([
  ['missing description', /[\s\S]+/, ''],
  ['changed scope', /the next/, 'all'],
  ['changed bonus', /10%/, '15%'],
  ['changed cap', /2 times/, '3 times'],
] as const)(
  'rejects Fandom Power data drift (%s)',
  (_, pattern, replacement) => {
    const characters = structuredClone(getCharactersDetailedJSONData())
    const pitch = characters.Aria.skills.Basic.Description.find(
      ({ Name }) => Name === 'Basic Attack: Perfect Pitch'
    )!
    pitch.Desc = pitch.Desc!.replace(pattern, replacement)
    expect(() => getCharactersData(characters)).toThrow(/Aria.*Fandom Power/)
  }
)
