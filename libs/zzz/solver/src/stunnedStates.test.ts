import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc, StatFilter } from '@genshin-optimizer/zzz/db'
import { StatFilterTagToTag } from '@genshin-optimizer/zzz/db'
import { maxedDevWengine } from '@genshin-optimizer/zzz/db/devData'
import {
  conditionalEntries,
  enemy,
  loadFormulaSheets,
  ownBuff,
  Read,
  teamData,
  toTag,
  withPreset,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { beforeAll, expect, test } from 'vitest'
import { findUpgrades, type TargetFrame } from './index'
import { smallInventory } from './smallInventoryTestUtils'
import { solverPerTest, wornBy } from './solverTestUtils'

// With Trigger, Soldier 11's Fire DMG Bonus is higher against a Stunned enemy.
// No other stat that can have a limit depends on it.
const key = 'Soldier11'
const teammate = 'Trigger'
const engine = { ...maxedDevWengine('DemaraBatteryMarkII'), id: 'engine' }
const { discsBySlot, allBuilds } = smallInventory({
  dmg: 'fire_dmg_',
  set: 'InfernoMetal',
})

beforeAll(() => loadFormulaSheets([key, teammate], [engine.key]))

const solver = solverPerTest()

const settings = (stunned: boolean) => [
  conditionalEntries(teammate, teammate, null)('aftershock_hit', 1),
  conditionalEntries('WoodpeckerElectro', key, null)('crit_basic_dodge_ex', 2),
  ...(stunned ? [conditionalEntries('enemy', key, null)('isStunned', 1)] : []),
]
/** The Agent's sheet. The first state is that of the shared settings. */
const sheet = (discs: ICachedDisc[], stunned: boolean, mixed = false) =>
  zzzCalculatorWithEntries([
    ...teamData([key, teammate]),
    ...wornBy(key, engine, discs),
    ...wornBy(teammate),
    ownBuff.common.critMode.add('avg'),
    ...withPreset('preset0', ...settings(stunned)),
    ...(mixed ? withPreset('preset1', ...settings(!stunned)) : []),
    enemy.common.def.add(953),
    enemy.common.stun_.add(1.75),
    enemy.common.unstun_.add(1),
  ]).withTag({ src: key, dst: key, preset: 'preset0' })

const hits = {
  basic: toTag({
    sheet: key,
    name: 'BasicAttackFireSuppression_3',
    dim: 'standardDmg',
  })!,
  anomaly: toTag({
    sheet: key,
    name: 'anomalyDmgInst',
    dim: 'anomalyDmg',
  })!,
}
type Hit = { hit: keyof typeof hits; count: number; stunned: boolean }
// The first one in the list decides about the shared settings.
const mix: Hit[] = [
  { hit: 'basic', count: 2, stunned: true },
  { hit: 'basic', count: 8, stunned: false },
  { hit: 'anomaly', count: 1, stunned: false },
  { hit: 'anomaly', count: 4, stunned: true },
]
const frames = (list: Hit[]): TargetFrame[] =>
  list.map(({ hit, count, stunned }) => ({
    tag: hits[hit],
    multiplier: count,
    ...(stunned !== list[0].stunned && { preset: 'preset1' as const }),
  }))

const limit: StatFilter = {
  tag: { q: 'dmg_', qt: 'final', attribute: 'fire' },
  value: 45,
  isMax: false,
  disabled: false,
}
const read = (tag: ConstructorParameters<typeof Read>[0]) =>
  new Read(tag, undefined)

/** Each build alone in one state, as the sheets show it. */
type Values = Record<keyof typeof hits | 'fire', number>
let values: { ids: string; states: Map<boolean, Values> }[]
beforeAll(() => {
  const fire = read(StatFilterTagToTag(limit.tag))
  values = allBuilds.map((build) => ({
    ids: build.map(({ id }) => id).join(),
    states: new Map(
      [true, false].map((stunned) => {
        const calc = sheet(build, stunned)
        return [
          stunned,
          {
            basic: calc.compute(read(hits.basic)).val,
            anomaly: calc.compute(read(hits.anomaly)).val,
            fire: calc.compute(fire).val,
          },
        ]
      })
    ),
  }))
}, 60000)
const total = ({ states }: (typeof values)[number], list: Hit[]) =>
  list.reduce(
    (sum, { hit, count, stunned }) => sum + count * states.get(stunned)![hit],
    0
  )
/** Every build that keeps to the limit in this state, best first. */
const ranked = (list: Hit[], limited?: boolean) =>
  values
    .filter(
      ({ states }) =>
        limited === undefined || states.get(limited)!.fire >= limit.value / 100
    )
    .map((value) => ({ ids: value.ids, value: total(value, list) }))
    .sort((a, b) => b.value - a.value)

const search = (list: Hit[], statFilters: StatFilter[]) =>
  solver().findBuilds(
    {
      characterKey: key,
      calc: sheet([], list[0].stunned, true),
      target: frames(list),
      hitFrames: frames(list),
      statFilters,
      setFilter2: [],
      setFilter4: [],
      allowRainbow: true,
      wengines: [engine],
      discsBySlot,
      numWorkers: 2,
      numOfBuilds: 5,
    },
    () => {}
  )

const orders = {
  Stunned: mix,
  'not Stunned': [mix[2], mix[3], mix[1], mix[0]],
}

test.each(Object.entries(orders))(
  'finds the best of every possible build for a mix whose first hit is %s, and limits stats in its state',
  async (_, list) => {
    expect(allBuilds).toHaveLength(3 ** 6)
    const [{ stunned }] = list
    for (const limited of [undefined, stunned]) {
      const found = await search(list, limited === undefined ? [] : [limit])
      const expected = ranked(list, limited)
      expect(found).toHaveLength(5)
      found.forEach(({ discIds, value, hitValues }, i) => {
        const ids = allDiscSlotKeys.map((slot) => discIds[slot]).join()
        expect(ids).toBe(expected[i].ids)
        expect(value / expected[i].value).toBeCloseTo(1, 10)
        // Each hit adds what it deals alone in its own state.
        const { states } = values.find((value) => value.ids === ids)!
        expect(hitValues).toHaveLength(list.length)
        list.forEach(({ hit, count, stunned }, at) => {
          const alone = count * states.get(stunned)![hit]
          expect(hitValues![at] / alone).toBeCloseTo(1, 10)
        })
      })
    }
  },
  60000
)

test('neither state alone, nor the other one for the limit, has the same best builds', () => {
  const best = (list: Hit[], limited?: boolean) =>
    ranked(list, limited)
      .slice(0, 5)
      .map(({ ids }) => ids)
  for (const stunned of [true, false])
    expect(best(mix.map((hit) => ({ ...hit, stunned })))).not.toEqual(best(mix))
  expect(best(mix, true)).not.toEqual(best(mix, false))
  expect(best(mix, true)).not.toEqual(best(mix))
})

test('compares upgrade candidates by the total of both states', async () => {
  const [worn] = allBuilds
  const candidate = discsBySlot['4'][1]
  const found = []
  for await (const batch of findUpgrades(
    {
      characterKey: key,
      calc: sheet(worn, mix[0].stunned, true),
      target: frames(mix),
      wengine: engine,
      equipped: Object.fromEntries(worn.map((disc) => [disc.slotKey, disc])),
    },
    [candidate],
    new AbortController().signal
  ))
    found.push(...batch)
  const dealtBy = (build: ICachedDisc[]) => {
    const ids = build.map(({ id }) => id).join()
    return total(values.find((value) => value.ids === ids)!, mix)
  }
  const [result] = found
  if (result.kind !== 'exact') throw new Error('Expected a finished disc')
  expect(result.current / dealtBy(worn)).toBeCloseTo(1, 10)
  const swapped = worn.map((disc) => (disc.slotKey === '4' ? candidate : disc))
  expect(result.value / dealtBy(swapped)).toBeCloseTo(1, 10)
})

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM matches single and fractional mixed-state hits, limits and reachable values',
  async () => {
    const { expectWasmParity } = await import('./wasmParityTestUtils.js')
    const calc = sheet([], true, true)
    for (const list of [
      mix.slice(0, 1),
      mix.map((h, i) => ({ ...h, count: h.count + 0.1 * (i + 1) })),
    ]) {
      const target = frames(list)
      await expectWasmParity({
        characterKey: key,
        calc,
        target,
        hitFrames: target,
        statFilters: [
          limit,
          { ...limit, value: 0, isMax: true, disabled: true },
        ],
        setFilter2: [],
        setFilter4: [],
        allowRainbow: true,
        wengines: [engine],
        discsBySlot,
        numWorkers: 1,
        numOfBuilds: 8,
      })
    }
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM chooses the shared arithmetic before a limit fixes a stat across W-Engine configurations',
  async () => {
    const { expectWasmParity } = await import('./wasmParityTestUtils.js')
    const target = frames(mix.slice(0, 1))
    await expectWasmParity({
      characterKey: key,
      calc: sheet([], true, true),
      target,
      hitFrames: target,
      statFilters: [limit],
      setFilter2: [],
      setFilter4: [],
      allowRainbow: true,
      wengines: [engine, { ...engine, id: 'lower', level: engine.level - 1 }],
      discsBySlot,
      numWorkers: 1,
      numOfBuilds: 8,
    })
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM matches grouped mixed Stunned states and active limits with explicit set filters',
  async () => {
    const { expectWasmParity } = await import('./wasmParityTestUtils.js')
    const target = frames(mix)
    for (const allowRainbow of [true, false])
      await expectWasmParity({
        characterKey: key,
        calc: sheet([], true, true),
        target,
        hitFrames: target,
        statFilters: [limit],
        setFilter2: ['BranchBladeSong', 'WoodpeckerElectro'],
        setFilter4: ['InfernoMetal'],
        allowRainbow,
        wengines: [engine],
        discsBySlot,
        numWorkers: 1,
        numOfBuilds: 8,
      })
  }
)
