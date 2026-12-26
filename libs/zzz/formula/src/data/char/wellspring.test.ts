import { conditionalEntries } from '../util'
import { squad } from './testSquad'

const toggles = {
  Lucia: 'etherVeil',
  Yidhari: 'etherVeil',
  Zhao: 'etherVeilWellspring',
} as const
type Source = keyof typeof toggles

/** A member, with their Wellspring on if they are in `on` */
const member = (key: Source, on: readonly Source[], mindscape = 0) => ({
  key,
  mindscape,
  conds: { [toggles[key]]: +on.includes(key) },
})

const subsets = (agents: readonly Source[]) =>
  agents.reduce<Source[][]>(
    (sets, agent) => [...sets, ...sets.map((set) => [...set, agent])],
    [[]]
  )

// ZZZ 3.4, HakushinData c89ce79, character/1451.json:1825, 1051.json:1232 and
// 1341.json:1625. In the game data all three trigger one ability, which is
// prolonged instead of stacked:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Player_ThemeSpace_Type_01.json#L15-L32
describe('Ether Veil: Wellspring', () => {
  describe.each([
    { agents: ['Lucia'], others: ['Anby', 'Piper'] },
    { agents: ['Yidhari'], others: ['Anby', 'Piper'] },
    { agents: ['Zhao'], others: ['Anby', 'Piper'] },
    { agents: ['Lucia', 'Yidhari'], others: ['Anby'] },
    { agents: ['Lucia', 'Zhao'], others: ['Anby'] },
    { agents: ['Yidhari', 'Zhao'], others: ['Anby'] },
    { agents: ['Zhao', 'Yidhari', 'Lucia'], others: [] },
  ] as const)('with $agents in the squad', ({ agents, others }) => {
    it.each(subsets(agents).map((on) => ({ on, hp_: on.length ? 0.05 : 0 })))(
      'gives every member $hp_ Max HP with $on on',
      ({ on, hp_ }) => {
        const { initial, final } = squad([
          ...agents.map((key) => member(key, on)),
          ...others.map((key) => ({ key })),
        ])
        for (const key of [...agents, ...others]) {
          expect(initial(key, 'hp')).toBeGreaterThan(0)
          expect(final(key, 'hp') / initial(key, 'hp')).toBeCloseTo(1 + hp_, 8)
        }
      }
    )
  })

  it.each([
    { absent: 'Lucia', present: 'Yidhari' },
    { absent: 'Lucia', present: 'Zhao' },
    { absent: 'Yidhari', present: 'Lucia' },
    { absent: 'Yidhari', present: 'Zhao' },
    { absent: 'Zhao', present: 'Lucia' },
    { absent: 'Zhao', present: 'Yidhari' },
  ] as const)(
    'ignores a saved Wellspring from an absent $absent for $present',
    ({ absent, present }) => {
      const ratio = (on: Source[]) => {
        const { initial, final } = squad(
          [member(present, on), { key: 'Anby' }],
          [conditionalEntries(absent, absent, null)(toggles[absent], 1)]
        )
        return final('Anby', 'hp') / initial('Anby', 'hp')
      }
      expect(ratio([])).toBeCloseTo(1, 8)
      expect(ratio([present])).toBeCloseTo(1.05, 8)
    }
  )
})

// Yidhari's M4 works in any Agent's Wellspring (#638), as Lucia's Mindscapes do
// (#556, see Lucia.test.ts). Zhao's ATK follows her own toggle only (#464),
// because the game needs her to activate it.
describe('personal Ether Veil: Wellspring effects', () => {
  const everySubset = subsets(['Lucia', 'Yidhari', 'Zhao']).map((on) => ({
    on,
  }))

  // HakushinData c89ce79, character/1051.json:1949. The game checks for the zone
  // `ThemeSpace_Type_01`, whoever activated it:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Yidhari_Talent_03.json#L10
  it.each(everySubset)("gives Yidhari's M4 Max HP with $on on", ({ on }) => {
    const { initial, final } = squad([
      member('Lucia', on),
      member('Yidhari', on, 4),
      member('Zhao', on),
    ])
    expect(final('Yidhari', 'hp') / initial('Yidhari', 'hp')).toBeCloseTo(
      1 + (on.length ? 0.05 + 0.05 : 0),
      8
    )
  })

  // HakushinData c89ce79, character/1341.json:1625
  it.each(everySubset)(
    "gives Zhao's Core Passive ATK with $on on",
    ({ on }) => {
      const { initial, final } = squad([
        member('Lucia', on),
        member('Yidhari', on),
        member('Zhao', on),
      ])
      for (const key of ['Lucia', 'Yidhari', 'Zhao'] as const)
        expect(final(key, 'atk') - initial(key, 'atk')).toBeCloseTo(
          on.includes('Zhao') ? 1000 : 0,
          6
        )
    }
  )
})
