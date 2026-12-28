import { indexFormulas } from '@genshin-optimizer/game-opt/engine'
import {
  allBangbooKeys,
  allCharacterKeys,
  allWengineKeys,
  isDiscSetKey,
  isWengineKey,
} from '@genshin-optimizer/zzz/consts'
import {
  Calculator,
  calculatorForCandidates,
  calculatorForWengines,
  charTagMapNodeEntries,
  conditionalEntries,
  discTagMapNodeEntries,
  loadedSheetEntries,
  loadFormulaSheets,
  own,
  ownBuff,
  teamData,
  wengineTagMapNodeEntries,
  withMember,
  zzzCalculatorWithEntries,
} from '.'
import { compileKeys } from './data/compile'
import { compiledSheets } from './data/runtime'

const members = ['Ben', 'Caesar'] as const
const agent = {
  level: 60,
  promotion: 5,
  mindscape: 0,
  potential: 0,
  basic: 0,
  dodge: 0,
  special: 0,
  assist: 0,
  chain: 0,
  core: 0,
} as const
const engine = {
  key: 'IridescentStarsong',
  phase: 5,
  level: 60,
  modification: 5,
} as const

// The set reads the settings of every Agent with an Ether Veil. This has to come
// first, while none of their sheets are loaded.
it('turns on White Water Ballad with only the sheets of the squad loaded', async () => {
  const crit = (
    squad: readonly ('Piper' | 'Zhao')[],
    sheet: 'WhiteWaterBallad' | 'Zhao',
    name: string,
    value: number
  ) =>
    zzzCalculatorWithEntries([
      ...teamData(squad),
      ...squad.flatMap((key) =>
        withMember(key, ...charTagMapNodeEntries({ ...agent, key }))
      ),
      ...withMember(
        'Piper',
        ...discTagMapNodeEntries({}, { WhiteWaterBallad: 4 })
      ),
      conditionalEntries(
        sheet,
        sheet === 'Zhao' ? 'Zhao' : 'Piper',
        null
      )(name, value),
    ])
      .withTag({ src: 'Piper', dst: 'Piper' })
      .compute(own.combat.crit_).val

  await loadFormulaSheets(['Piper'], [])
  expect(loadedSheetEntries('Zhao')).toBeUndefined()
  expect(crit(['Piper'], 'WhiteWaterBallad', 'inEtherVeil', 0)).toBe(0)
  expect(crit(['Piper'], 'WhiteWaterBallad', 'inEtherVeil', 1)).toBeCloseTo(0.1)
  await loadFormulaSheets(['Zhao'], [])
  const squad = ['Zhao', 'Piper'] as const
  expect(loadedSheetEntries('Lucia')).toBeUndefined()
  expect(crit(squad, 'Zhao', 'etherVeilWellspring', 0)).toBe(0)
  expect(crit(squad, 'Zhao', 'etherVeilWellspring', 1)).toBeCloseTo(0.1)
})

it('shares a pending sheet between readers and returns synchronously once warm', async () => {
  const first = loadFormulaSheets(['Nicole'], [])
  expect(first).toBeInstanceOf(Promise)
  expect(loadFormulaSheets(['Nicole'], [])).toBe(first)
  await first
  expect(loadFormulaSheets(['Nicole'], [])).toBeUndefined()
})

it('loads teammate W-Engine buffs once and leaves existing calculators intact', async () => {
  await loadFormulaSheets(members, [])
  const entries = [
    ...teamData(members),
    ...members.flatMap((key) =>
      withMember(key, ...charTagMapNodeEntries({ ...agent, key }))
    ),
  ]
  const receiver = { src: 'Caesar', dst: 'Caesar' }
  const before = zzzCalculatorWithEntries(entries).withTag(receiver)
  await Promise.all([
    loadFormulaSheets(members, [engine.key]),
    loadFormulaSheets(['Ben'], [engine.key]),
  ])
  const after = zzzCalculatorWithEntries([
    ...entries,
    ...withMember('Ben', ...wengineTagMapNodeEntries(engine)),
    conditionalEntries(engine.key, 'Ben', null)('shieldGranted', 1),
    conditionalEntries(engine.key, 'Ben', null)('aftershock', 2),
  ]).withTag(receiver)
  expect(after.compute(own.final.common_dmg_).val).toBeCloseTo(0.272)
  expect(
    after.compute(own.final.laceration_dmg_).val -
      before.compute(own.final.laceration_dmg_).val
  ).toBeCloseTo(0.24)
  expect(before.compute(own.final.common_dmg_).val).toBe(0)
})

it('rejects candidate scoring without the original team inputs', () => {
  const { keys, values } = compiledSheets()
  const catalog = new Calculator(keys, values)
  expect(() => calculatorForCandidates(catalog, 'Anby')).toThrow(
    'Expected a ZZZ team calculator'
  )
})

it('keeps the active team and its conditionals when scoring a new W-Engine candidate', async () => {
  await loadFormulaSheets(['Anby'], [])
  const calc = zzzCalculatorWithEntries([
    ...teamData(['Anby']),
    ...withMember(
      'Anby',
      ...charTagMapNodeEntries({ ...agent, key: 'Anby' }),
      ...wengineTagMapNodeEntries({ ...engine, key: 'SteamOven' })
    ),
    conditionalEntries('SteamOven', 'Anby', null)('stacks', 4),
  ]).withTag({ src: 'Anby', dst: 'Anby' })
  const search = await calculatorForWengines(calc, ['SteamOven'])
  expect(search.compute(own.combat.impact_).val).toBeCloseTo(4 * 0.032)
})

it('matches a single catalog after interleaved reverse-order sheet loads', async () => {
  const before = zzzCalculatorWithEntries([])
  // Publish each batch separately so late sheets precede earlier loads on
  // shared W-Engine tags, including across catalog compaction.
  for (const key of allWengineKeys.slice(-10).reverse()) {
    await loadFormulaSheets([], [key])
    zzzCalculatorWithEntries([])
  }
  await loadFormulaSheets([...allCharacterKeys].reverse(), [], allBangbooKeys)
  zzzCalculatorWithEntries([])
  await loadFormulaSheets([], allWengineKeys)
  const entries = [
    ...teamData(['Anby']),
    ...withMember(
      'Anby',
      ...charTagMapNodeEntries({ ...agent, key: 'Anby' }),
      ...wengineTagMapNodeEntries({ ...engine, key: 'SteamOven' })
    ),
    conditionalEntries('SteamOven', 'Anby', null)('stacks', 4),
  ]
  const lazy = zzzCalculatorWithEntries(entries)
  const { data } = await import('./data/index.js')
  const keys = compileKeys()
  const eager = new Calculator(keys, indexFormulas(keys, [...data, ...entries]))
  const seen = new Set<string>()
  for (const { tag } of data) {
    const id = eager.cache.keys.get(tag)
    const key = id.join(',')
    if (seen.has(key)) continue
    seen.add(key)
    const actual = lazy.nodes.entries(lazy.cache.keys.get(tag))
    const expected = eager.nodes.entries(id)
    if (
      actual.length !== expected.length ||
      actual.some((entry, i) => entry !== expected[i])
    )
      throw new Error(`Different matching entries for ${JSON.stringify(tag)}`)
  }
  const member = { src: 'Anby', dst: 'Anby' }
  for (const query of [own.final.atk, own.final.impact, own.combat.impact_]) {
    expect(lazy.withTag(member).compute(query).val).toBe(
      eager.withTag(member).compute(query).val
    )
  }
  expect(lazy.cache.keys.data.sheet).toBe(before.cache.keys.data.sheet)
}, 30000)

it('gathers only equipped sheets for each member after loading search candidates', async () => {
  const squad = ['Anby', ...members] as const
  await loadFormulaSheets(squad, allWengineKeys)
  const calc = zzzCalculatorWithEntries([
    ...teamData(squad),
    ...squad.flatMap((key) =>
      withMember(key, ...charTagMapNodeEntries({ ...agent, key }))
    ),
    ...withMember(
      'Anby',
      ...wengineTagMapNodeEntries(undefined),
      ...discTagMapNodeEntries(
        { atk: 15 },
        { SwingJazz: 1, BranchBladeSong: 2 }
      )
    ),
    ...withMember(
      'Ben',
      ...wengineTagMapNodeEntries(engine),
      ...discTagMapNodeEntries({}, { SwingJazz: 4 })
    ),
    ...withMember(
      'Caesar',
      ...wengineTagMapNodeEntries({ ...engine, key: 'SteamOven' }),
      ...discTagMapNodeEntries({}, {})
    ),
  ])
  // Gather includes even disabled entries, unlike the visible formula list.
  const equipment = (src: (typeof squad)[number]) => {
    const view = calc.withTag({ src, dst: src })
    return new Set(
      [own.base.atk, ownBuff.listing.buffs].flatMap(({ tag }) =>
        view
          .gather(tag)
          .filter(({ meta }) => meta.tag?.src === src)
          .map(({ meta }) => meta.tag?.sheet)
          .filter((key) => isDiscSetKey(key) || isWengineKey(key))
      )
    )
  }
  expect(equipment('Anby')).toEqual(new Set(['BranchBladeSong']))
  expect(equipment('Ben')).toEqual(new Set([engine.key, 'SwingJazz']))
  expect(equipment('Caesar')).toEqual(new Set(['SteamOven']))
  const view = calc.withTag({ src: 'Anby', dst: 'Anby' })
  expect(view.compute(own.initial.atk).val).toBeCloseTo(
    view.compute(own.base.atk).val + 15
  )

  const search = await calculatorForWengines(view, ['SteamOven', engine.key])
  const engines = (c: typeof view) =>
    c
      .gather(own.base.atk.tag)
      .map(({ meta }) => meta.tag?.sheet)
      .filter(isWengineKey)
  expect(engines(search)).toEqual(
    expect.arrayContaining(['SteamOven', engine.key])
  )
  expect(engines(search.withTag({ src: 'Ben', dst: 'Ben' }))).toEqual([
    engine.key,
  ])
  expect(engines(view)).toEqual([])
  const untagged = await calculatorForWengines(calc, ['SteamOven', engine.key])
  expect(engines(untagged.withTag(view.cache.tag))).toEqual(engines(search))
  const sets = search
    .gather(ownBuff.listing.buffs.tag)
    .filter(({ meta }) => meta.tag?.src === 'Anby')
    .map(({ meta }) => meta.tag?.sheet)
    .filter(isDiscSetKey)
  expect(sets).toContain('SwingJazz')
  expect(sets.filter((key) => key === 'BranchBladeSong')).toHaveLength(
    search.gather(ownBuff.listing.buffs.sheet('BranchBladeSong').tag).length
  )
})
