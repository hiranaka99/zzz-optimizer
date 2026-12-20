import { compileTagMapValues } from '@genshin-optimizer/pando/engine'
import { allCharacterKeys, allWengineKeys } from '@genshin-optimizer/zzz/consts'
import {
  Calculator,
  calculatorForWengines,
  charTagMapNodeEntries,
  conditionalEntries,
  loadFormulaSheets,
  own,
  teamData,
  wengineTagMapNodeEntries,
  withMember,
  zzzCalculatorWithEntries,
} from '.'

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
}
const engine = {
  key: 'IridescentStarsong',
  phase: 5,
  level: 60,
  modification: 5,
} as const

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
  await loadFormulaSheets([...allCharacterKeys].reverse(), [])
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
  const { keys, values, data } = await import('./data/index.js')
  const eager = new Calculator(keys, values, compileTagMapValues(keys, entries))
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
