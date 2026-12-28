import { getCharactersDetailedJSONData } from '@genshin-optimizer/zzz/dm'
import aria from '../../mappedStats/char/maps/Aria'
import harumasa from '../../mappedStats/char/maps/Harumasa'
import miyabi from '../../mappedStats/char/maps/Miyabi'
import sunna from '../../mappedStats/char/maps/Sunna'
import { getCharactersData } from './src/characterData'

const text = {
  fandomPower: ['Aria', 'Basic', 'Basic Attack: Perfect Pitch'],
  ariaVeil: ['Aria', 'Chain', 'Ultimate: 100% Energy'],
  sunnaVeil: [
    'Sunna',
    'Special',
    'EX Special Attack: Special Photography Technique',
  ],
  chordination: ['Sunna', 'Special', 'EX Special Attack: Bubblegum Barrage'],
  // HakushinData c89ce79, character/1591.json:271–272,1040–1041.
  tempered: ['Sigrid', 'Chain', 'Chain Attack: Encroaching Ice'],
  block: ['Sigrid', 'Basic', 'Basic Attack: Converging Spear'],
} as const

it.each([
  ['fandomPower', /[\s\S]+/, '', /Aria.*Fandom Power/],
  ['fandomPower', /10%/, '15%', /Aria.*Fandom Power/],
  ['ariaVeil', /[\s\S]+/, '', /Aria.*Ether Veil/],
  ['ariaVeil', /[\s\S]+/, '$&$&', /Aria.*Ether Veil/],
  ['ariaVeil', /50 ATK/, '51 ATK', /Aria.*Ether Veil/],
  ['sunnaVeil', /[\s\S]+/, '', /Sunna.*Ether Veil/],
  ['sunnaVeil', /[\s\S]+/, '$&$&', /Sunna.*Ether Veil/],
  ['sunnaVeil', /50 ATK/, '51 ATK', /Sunna.*Ether Veil/],
  ['chordination', /[\s\S]+/, '', /Sunna.*Angelic Chord-ination/],
  ['chordination', /[\s\S]+/, '$&$&', /Sunna.*Angelic Chord-ination/],
  ['tempered', /[\s\S]+/, '', /Sigrid: missing or ambiguous bonus/],
  ['tempered', /[\s\S]+/, '$&$&', /Sigrid: missing or ambiguous bonus/],
  ['block', /\d+% more Daze/, '99% more Daze', /Sigrid: .* disagrees with/],
] as const)(
  'rejects changed %s text (%s to "%s")',
  (name, pattern, replacement, error) => {
    const characters = structuredClone(getCharactersDetailedJSONData())
    const [key, skill, title] = text[name]
    const description = characters[key].skills[skill].Description.find(
      ({ Name, Desc }) => Name === title && Desc
    )!
    description.Desc = description.Desc!.replace(pattern, replacement)
    expect(() => getCharactersData(characters)).toThrow(error)
  }
)

// The formula tests read only some levels of these. ZZZ 3.4, HakushinData c89ce79
it('reads every Core and Potential level', () => {
  // character/1501.json, Core Passive. Each value is the displayed percentage
  // divided by the displayed Mastery step:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L15926-L16048
  expect(aria.core.abloom).toEqual({
    ether: [0.138, 0.16, 0.183, 0.206, 0.229, 0.252, 0.275],
    electric: [0.072, 0.083, 0.095, 0.107, 0.119, 0.131, 0.143],
    fire: [0.179, 0.208, 0.238, 0.268, 0.298, 0.327, 0.357],
    physical: [0.0125, 0.0146, 0.0167, 0.0188, 0.0208, 0.0229, 0.025],
    ice: [0.018, 0.021, 0.024, 0.027, 0.03, 0.033, 0.036],
    wind: [0.007, 0.008, 0.009, 0.011, 0.012, 0.013, 0.014],
  })
  // character/1201.json:2119-2160, "Potential Awakening: Focus"
  expect(harumasa.potential).toEqual({
    atk_: [0, 0, 0.04, 0.06, 0.08, 0.1, 0.12],
    electric_resIgn_: [0, 0, 0.05, 0.075, 0.1, 0.125, 0.15],
  })
  // character/1091.json:1708-1792
  expect(miyabi.core.anomBuildup_).toEqual([
    0.14, 0.15, 0.16, 0.17, 0.18, 0.19, 0.2,
  ])
  // character/1491.json:1569-1653
  expect(sunna.core).toMatchObject({
    max_atk: [525, 615, 705, 795, 885, 975, 1050],
    catsGazeAttack: [1.5, 1.75, 2, 2.25, 2.5, 2.75, 3],
    catsGazeAnomaly: [2.4, 2.8, 3.2, 3.6, 4, 4.4, 4.8],
    catsGazeCritDmg_: [0.8, 0.9, 1, 1.2, 1.3, 1.4, 1.5],
  })
})
