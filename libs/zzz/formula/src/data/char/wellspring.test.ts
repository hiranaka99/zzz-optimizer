import { conditionalEntries } from '../util'
import { type CritMode, squad } from './testSquad'
import { wellspringOn } from './wellspring'

const toggles = {
  Lucia: 'etherVeil',
  Yidhari: 'etherVeil',
  Zhao: 'etherVeilWellspring',
} as const
type Source = keyof typeof toggles

type Setup = {
  mindscape?: number
  extra?: Record<string, number>
}
/** A member, with their Wellspring on if they are in `on` */
const member = (
  key: Source,
  on: readonly Source[],
  { mindscape = 0, extra = {} }: Setup = {}
) => ({
  key,
  mindscape,
  conds: { [toggles[key]]: +on.includes(key), ...extra },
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

  // Sheer Force is 30% of ATK and 10% of Max HP (see common/index.ts). Zhao's
  // own Wellspring also gives 1,000 ATK at Core F.
  it.each(
    subsets(['Lucia', 'Yidhari', 'Zhao']).map((on) => ({
      on,
      hp_: on.length ? 0.05 : 0,
      atk: on.includes('Zhao') ? 1000 : 0,
    }))
  )("raises Yidhari's Sheer Force once with $on on", ({ on, hp_, atk }) => {
    const { initial, final } = squad([
      member('Yidhari', on),
      member('Lucia', on),
      member('Zhao', on),
    ])
    expect(
      final('Yidhari', 'sheerForce') - initial('Yidhari', 'sheerForce')
    ).toBeCloseTo(initial('Yidhari', 'hp') * hp_ * 0.1 + atk * 0.3, 6)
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

  it.each(subsets(['Lucia', 'Yidhari', 'Zhao']).map((on) => ({ on })))(
    'tells every member whether it is on with $on on',
    ({ on }) => {
      const { calc } = squad([
        member('Lucia', on),
        member('Yidhari', on),
        member('Zhao', on),
      ])
      for (const key of ['Lucia', 'Yidhari', 'Zhao'] as const)
        expect(
          calc.withTag({ src: key, dst: key }).compute(wellspringOn(key)).val
        ).toBe(on.length ? 1 : 0)
    }
  )
})

// Lucia's Mindscapes (#556) and Yidhari's M4 (#638) work in any Agent's
// Wellspring. See Lucia.test.ts for other Ether Veils. Zhao's ATK follows her own
// toggle only (#464), because the game needs her to activate it.
describe('personal Ether Veil: Wellspring effects', () => {
  const everySubset = subsets(['Lucia', 'Yidhari', 'Zhao']).map((on) => ({
    on,
  }))

  // HakushinData c89ce79, character/1451.json:1851
  it.each(everySubset)("gives Lucia's M2 Sheer DMG with $on on", ({ on }) => {
    const { final } = squad([
      member('Lucia', on, { mindscape: 2, extra: { darkbreaker: 1 } }),
      member('Yidhari', on),
      member('Zhao', on),
    ])
    expect(final('Yidhari', 'sheer_dmg_')).toBeCloseTo(on.length ? 0.15 : 0, 8)
  })

  // HakushinData c89ce79, character/1451.json:1875
  it.each(everySubset)("gives Lucia's M6 ATK with $on on", ({ on }) => {
    const { initial, final } = squad([
      member('Lucia', on, { mindscape: 6 }),
      member('Yidhari', on),
      member('Zhao', on),
    ])
    expect(final('Lucia', 'atk') - initial('Lucia', 'atk')).toBeCloseTo(
      (on.length ? initial('Lucia', 'hp') * 0.02 : 0) +
        (on.includes('Zhao') ? 1000 : 0),
      6
    )
  })

  const harmony = 'SpecialAttackSymphonyOfTheReaperStorm_1:standardDmg'
  const harmonyDmg = (
    on: readonly Source[],
    mindscape: number,
    critMode: CritMode
  ) =>
    squad(
      [member('Lucia', on, { mindscape }), member('Yidhari', on)],
      [],
      critMode
    ).formula('Lucia', harmony)

  // HakushinData c89ce79, character/1451.json:1851
  it.each(
    subsets(['Lucia', 'Yidhari']).map((on) => ({
      on,
      mult: on.length ? 1.15 : 1,
    }))
  )(
    "multiplies Lucia's M2 Harmony DMG by $mult with $on on",
    ({ on, mult }) => {
      const base = harmonyDmg(on, 1, 'nonCrit')
      expect(base).toBeGreaterThan(0)
      expect(harmonyDmg(on, 2, 'nonCrit') / base).toBeCloseTo(mult, 8)
    }
  )

  // HakushinData c89ce79, character/1451.json:1875, over the 5% CRIT Rate and
  // 50% CRIT DMG at :56-57
  it.each([
    { on: [], average: 1.025, crit: 1.5 },
    { on: ['Yidhari'], average: 1.8, crit: 1.8 },
    { on: ['Lucia'], average: 1.8, crit: 1.8 },
    { on: ['Lucia', 'Yidhari'], average: 1.8, crit: 1.8 },
  ] as const)(
    "crits Lucia's M6 Harmony for $crit with $on on",
    ({ on, average, crit }) => {
      const base = harmonyDmg(on, 6, 'nonCrit')
      expect(harmonyDmg(on, 6, 'avg') / base).toBeCloseTo(average, 8)
      expect(harmonyDmg(on, 6, 'crit') / base).toBeCloseTo(crit, 8)
    }
  )

  // HakushinData c89ce79, character/1051.json:1949. The game checks for the zone
  // `ThemeSpace_Type_01`, whoever activated it:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Yidhari_Talent_03.json#L10
  it.each(everySubset)("gives Yidhari's M4 Max HP with $on on", ({ on }) => {
    const { initial, final } = squad([
      member('Lucia', on),
      member('Yidhari', on, { mindscape: 4 }),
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
