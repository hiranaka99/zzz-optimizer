import { conditionalEntries } from '../util'
import { squad } from './testSquad'

// ZZZ 3.4, HakushinData c89ce79 character/{1491:706,1501:1335}.
it.each([
  [0, 0, 0],
  [1, 0, 50],
  [0, 1, 50],
  [1, 1, 50],
])(
  'grants one Delusion Reprise across the squad (Sunna %i, Aria %i)',
  (sunna, aria, grant) => {
    const team = squad([
      { key: 'Aria', conds: { etherVeil: aria } },
      { key: 'Anby' },
      { key: 'Sunna', mindscape: 1, conds: { etherVeil: sunna } },
    ])
    const plain = squad([
      { key: 'Aria' },
      { key: 'Anby' },
      { key: 'Sunna', mindscape: 1 },
    ])
    for (const key of ['Aria', 'Anby', 'Sunna'] as const) {
      expect(team.initial(key, 'atk')).toBe(plain.initial(key, 'atk'))
      expect(team.final(key, 'atk')).toBe(plain.final(key, 'atk') + grant)
    }
  }
)

// HakushinData c89ce79 character/1491.json:1679. Level 1, Core 0 ATK from
// stats/Data/Characters/{Sunna,Aria,Anby}.json:8.
const build = { level: 1, promotion: 0, core: 0 }
it.each([
  // Mindscape, Sunna, Aria, other Veil, final ATK for Sunna, Aria and Anby
  [1, 0, 0, 1, 108, 124, 95],
  [1, 1, 0, 1, 158, 174, 145],
  [2, 0, 0, 0, 108, 124, 95],
  [2, 0, 0, 1, 118.8, 136.4, 104.5],
  [2, 1, 0, 0, 168.8, 186.4, 154.5],
  [2, 0, 1, 0, 168.8, 186.4, 154.5],
  [2, 1, 1, 0, 168.8, 186.4, 154.5],
  [6, 1, 1, 1, 168.8, 186.4, 154.5],
])(
  'applies M2 once in any Veil at M%i (Sunna %i, Aria %i, other %i)',
  (mindscape, sunna, aria, otherEtherVeil, ...expected) => {
    const team = squad([
      {
        ...build,
        key: 'Sunna',
        mindscape,
        conds: { etherVeil: sunna, otherEtherVeil },
      },
      { ...build, key: 'Aria', conds: { etherVeil: aria } },
      { ...build, key: 'Anby' },
    ])
    const keys = ['Sunna', 'Aria', 'Anby'] as const
    expect(keys.map((key) => team.initial(key, 'atk'))).toEqual([108, 124, 95])
    keys.forEach((key, index) =>
      expect(team.final(key, 'atk')).toBeCloseTo(expected[index])
    )
  }
)

it('ignores a saved Veil from an absent Aria for both ATK effects', () => {
  const solo = (etherVeil: number) =>
    squad(
      [{ ...build, key: 'Sunna', mindscape: 2, conds: { etherVeil } }],
      [conditionalEntries('Aria', 'Aria', null)('etherVeil', 1)]
    )
  expect(solo(0).final('Sunna', 'atk')).toBe(108)
  expect(solo(1).final('Sunna', 'atk')).toBeCloseTo(168.8)
})

// Mindscape 2 checks the zone tag `ThemeSpace`, which Wellspring, Delusion
// Reprise and Cissia's Cold-Blooded all have (see Lucia.ts):
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Summer_Talent_02.json#L2-L15
it.each([
  { source: 'Aria', toggle: 'etherVeil' },
  { source: 'NangongYu', toggle: 'etherVeil' },
  { source: 'Cissia', toggle: 'etherVeil' },
  { source: 'Lucia', toggle: 'etherVeil' },
  { source: 'Yidhari', toggle: 'etherVeil' },
  { source: 'Zhao', toggle: 'etherVeilWellspring' },
] as const)(
  'gives the M2 squad ATK in the Ether Veil of $source, and only once',
  ({ source, toggle }) => {
    const anbyAtk = (mindscape: number, on: number, otherEtherVeil = 0) =>
      squad([
        { ...build, key: 'Sunna', mindscape, conds: { otherEtherVeil } },
        { ...build, key: source, conds: { [toggle]: on } },
        { ...build, key: 'Anby' },
      ]).final('Anby', 'atk')
    // Anby's initial ATK is 95
    expect(anbyAtk(2, 0)).toBeCloseTo(anbyAtk(1, 0))
    expect(anbyAtk(2, 1)).toBeCloseTo(anbyAtk(1, 1) + 9.5)
    expect(anbyAtk(2, 1, 1)).toBeCloseTo(anbyAtk(1, 1) + 9.5)
  }
)

it('ignores a saved Wellspring from an absent Lucia', () => {
  const solo = (etherVeil: number) =>
    squad(
      [{ ...build, key: 'Sunna', mindscape: 2 }],
      [conditionalEntries('Lucia', 'Lucia', null)('etherVeil', etherVeil)]
    ).final('Sunna', 'atk')
  expect(solo(1)).toBe(solo(0))
})
