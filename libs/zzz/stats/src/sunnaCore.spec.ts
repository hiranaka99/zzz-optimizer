import { getCharactersDetailedJSONData } from '@genshin-optimizer/zzz/dm'
import { getCharactersData } from './executors/gen-stats/src/characterData'
import { mappedStats } from './index'

// ZZZ 3.4, HakushinData c89ce79 character/1491.json:1569–1653.
it('maps Angelic Chord-ination’s initial ATK share and cap at every Core level', () => {
  const { coreParams } = getCharactersData().Sunna
  const { core } = mappedStats.char.Sunna
  const shares = [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3]
  const caps = [525, 615, 705, 795, 885, 975, 1050]
  expect(coreParams[0]).toEqual(shares)
  expect(coreParams[1]).toEqual(caps)
  expect(core.atk_).toEqual(shares)
  expect(core.max_atk).toEqual(caps)
})

// HakushinData c89ce79 character/1491.json:700–701, Bubblegum Barrage.
it('maps the duration granted by Sunna’s EX Special in seconds', () => {
  expect(getCharactersData().Sunna.angelicChordinationDuration).toBe(40)
  expect(mappedStats.char.Sunna.core.duration).toBe(40)
})

it.each(['missing', 'ambiguous'])(
  'rejects %s Angelic Chord-ination text',
  (kind) => {
    const characters = structuredClone(getCharactersDetailedJSONData())
    const barrage = characters.Sunna.skills.Special.Description.find(
      ({ Name, Desc }) =>
        Name === 'EX Special Attack: Bubblegum Barrage' && Desc
    )!
    barrage.Desc = kind === 'missing' ? '' : barrage.Desc!.repeat(2)
    expect(() => getCharactersData(characters)).toThrow(
      /Sunna.*Angelic Chord-ination/
    )
  }
)
