import { objKeyMap } from '@genshin-optimizer/common/util'
import { allDiscSlotKeys, type DiscSetKey } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import { maxedDevWengine } from '@genshin-optimizer/zzz/db/devData'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  discsToTagMapNodeEntries,
  enemy,
  type FormulaRef,
  loadFormulaSheets,
  ownBuff,
  Read,
  teamData,
  toTag,
  wengineTagMapNodeEntries,
  withMember,
  withPreset,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import {
  type BuildSolver,
  type BuildSolverArgs,
  createBuildSolver,
  findUpgrades,
  type TargetFrame,
} from './index'
import { smallInventory } from './smallInventoryTestUtils'

const key = 'Anby'
const engine = { ...maxedDevWengine('DemaraBatteryMarkII'), id: 'engine' }

beforeAll(() => loadFormulaSheets([key], [engine.key]))

let solver: BuildSolver
beforeEach(() => {
  vi.stubGlobal('Worker', SolverWorker)
  solver = createBuildSolver()
})
afterEach(() => {
  solver.cancel()
  vi.unstubAllGlobals()
})

const { discsBySlot, allBuilds } = smallInventory({
  dmg: 'electric_dmg_',
  set: 'ThunderMetal',
})

/** The sheet of the Agent with these discs. Every hit reads the same preset. */
const sheet = (discs: ICachedDisc[]) =>
  zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core: 6,
      }),
      ...wengineTagMapNodeEntries(engine),
      ...discsToTagMapNodeEntries(discs)
    ),
    ownBuff.common.critMode.add('avg'),
    ...withPreset(
      'preset0',
      conditionalEntries(
        'WoodpeckerElectro',
        key,
        null
      )('crit_basic_dodge_ex', 3),
      conditionalEntries('enemy', key, null)('isStunned', 1)
    ),
    enemy.common.def.add(953),
    enemy.common.stun_.add(1.5),
    enemy.common.unstun_.add(1),
  ]).withTag({ src: key, dst: key, preset: 'preset0' })

const hit = (name: string, dim = 'standardDmg') =>
  toTag({ sheet: key, name, dim } as FormulaRef)!
const hits = {
  basic: hit('BasicAttackTurboVolt_0'),
  chain: hit('ChainAttackElectroEngine_0'),
  ultimate: hit('UltimateOverdriveEngine_0'),
  anomaly: hit('anomalyDmgInst', 'anomalyDmg'),
  disorder: hit('disorderDmgInst_electric', 'anomalyDmg'),
}
type Counts = Partial<Record<keyof typeof hits, number>>
const frames = (counts: Counts) =>
  Object.entries(counts).map(([name, multiplier]) => ({
    tag: hits[name as keyof typeof hits],
    multiplier,
  }))

// What each hit deals with each build, as the sheets show it.
let values: (Record<keyof typeof hits, number> & { ids: string })[]
beforeAll(() => {
  const entries = Object.entries(hits) as [
    keyof typeof hits,
    typeof hits.basic,
  ][]
  values = allBuilds.map((build) => {
    const calc = sheet(build)
    return {
      ids: build.map(({ id }) => id).join(),
      ...(Object.fromEntries(
        entries.map(([name, tag]) => [
          name,
          calc.compute(new Read(tag, undefined)).val,
        ])
      ) as Record<keyof typeof hits, number>),
    }
  })
}, 60000)
const total = (value: (typeof values)[number], counts: Counts) =>
  Object.entries(counts).reduce(
    (sum, [name, count]) => sum + count * value[name as keyof typeof hits],
    0
  )
const ranked = (counts: Counts, legal: (ids: string) => boolean = () => true) =>
  values
    .filter(({ ids }) => legal(ids))
    .map((value) => ({ ids: value.ids, value: total(value, counts) }))
    .sort((a, b) => b.value - a.value)

let query: Omit<BuildSolverArgs, 'target'>
beforeAll(() => {
  query = {
    characterKey: key,
    calc: sheet([]),
    statFilters: [],
    setFilter2: [],
    setFilter4: [],
    allowRainbow: true,
    wengines: [engine],
    discsBySlot,
    numWorkers: 2,
    numOfBuilds: 5,
  }
})

const discOf = new Map(
  Object.values(discsBySlot)
    .flat()
    .map((disc) => [disc.id, disc])
)
/** Whether the build is 4 pieces of one set and 2 of another. */
function fourAndTwo(ids: string) {
  const counts = new Map<DiscSetKey, number>()
  for (const id of ids.split(',')) {
    const set = discOf.get(id)!.setKey
    counts.set(set, (counts.get(set) ?? 0) + 1)
  }
  return [...counts.values()].sort().join() === '2,4'
}

test.each<[string, Counts, single: keyof Counts]>([
  ['direct hits', { basic: 12, chain: 1.5, ultimate: 1 }, 'basic'],
  [
    'direct hits with an Anomaly and Disorder',
    { basic: 20, ultimate: 1, anomaly: 6, disorder: 2 },
    'anomaly',
  ],
  ['a direct hit with an Anomaly', { chain: 3, anomaly: 1 }, 'anomaly'],
])(
  'finds the best of every possible build for %s',
  async (_, counts, single) => {
    const search = (allowRainbow: boolean) =>
      solver.findBuilds(
        { ...query, target: frames(counts), allowRainbow },
        () => {}
      )
    expect(allBuilds).toHaveLength(3 ** 6)
    for (const allowRainbow of [true, false]) {
      const expected = ranked(counts, allowRainbow ? undefined : fourAndTwo)
      const found = await search(allowRainbow)
      expect(found).toHaveLength(5)
      found.forEach(({ discIds, value }, i) => {
        const ids = allDiscSlotKeys.map((slot) => discIds[slot]).join()
        expect(ids).toBe(expected[i].ids)
        expect(value / expected[i].value).toBeCloseTo(1, 10)
      })
    }
    // Otherwise a search for one hit would have done as well.
    expect(ranked(counts)[0].ids).not.toBe(ranked({ [single]: 1 })[0].ids)
  },
  60000
)

test('hits share the settings of the first preset, unless one names its own', async () => {
  const [worn] = allBuilds
  const search = async (target: TargetFrame[]) => {
    const [{ value }] = await solver.findBuilds(
      {
        ...query,
        target,
        discsBySlot: objKeyMap(allDiscSlotKeys, (_, i) => [worn[i]]),
        numOfBuilds: 1,
      },
      () => {}
    )
    return value
  }
  const read = new Read(hits.basic, undefined)
  const shared = sheet(worn).compute(read).val
  const other = sheet(worn).withTag({ preset: 'preset1' }).compute(read).val
  // Without the Stun DMG Multiplier and the set's conditional
  expect(other).toBeLessThan(shared)
  const twice = { tag: hits.basic, multiplier: 2 }
  const once = { tag: hits.basic, multiplier: 1 }
  expect((await search([twice, once])) / (3 * shared)).toBeCloseTo(1, 10)
  expect(
    (await search([twice, { ...once, preset: 'preset1' }])) /
      (2 * shared + other)
  ).toBeCloseTo(1, 10)
})

test('says what each hit adds to the score of a build, in the order it is given', async () => {
  const counts = { anomaly: 6, basic: 20, ultimate: 1 }
  const [anomaly, basic, ultimate] = frames(counts)
  const other = { ...basic, multiplier: 2, preset: 'preset1' as const }
  const target = [basic, ultimate, anomaly, other]
  const search = (hitFrames?: BuildSolverArgs['hitFrames']) =>
    solver.findBuilds({ ...query, target, hitFrames }, () => {})
  const builds = await search([anomaly, undefined, other, basic, ultimate])
  expect(builds).toHaveLength(5)
  for (const { discIds, value, hitValues } of builds) {
    const ids = allDiscSlotKeys.map((slot) => discIds[slot])
    const dealt = values.find((build) => build.ids === ids.join())!
    const calc = sheet(ids.map((id) => discOf.get(id)!))
    const alone = calc
      .withTag({ preset: 'preset1' })
      .compute(new Read(hits.basic, undefined)).val
    const expected = [
      6 * dealt.anomaly,
      0,
      2 * alone,
      20 * dealt.basic,
      dealt.ultimate,
    ]
    expect(hitValues).toHaveLength(5)
    hitValues!.forEach((hit, i) => {
      if (expected[i]) expect(hit / expected[i]).toBeCloseTo(1, 10)
      else expect(hit).toBe(0)
    })
    expect(hitValues!.reduce((sum, hit) => sum + hit) / value).toBeCloseTo(
      1,
      10
    )
  }
  // Asking for them changes nothing else.
  const without = await search()
  expect(without).toEqual(builds.map(({ hitValues: _, ...build }) => build))
  expect(without[0]).not.toHaveProperty('hitValues')
}, 60000)

test('upgrade candidates compare the total of all hits', async () => {
  const counts = { basic: 20, anomaly: 6 }
  const [worn] = allBuilds
  const candidate = discsBySlot['4'][1]
  const found = []
  for await (const batch of findUpgrades(
    {
      characterKey: key,
      calc: sheet(worn),
      target: frames(counts),
      wengine: engine,
      equipped: Object.fromEntries(worn.map((disc) => [disc.slotKey, disc])),
    },
    [candidate],
    new AbortController().signal
  ))
    found.push(...batch)
  const dealtBy = (build: ICachedDisc[]) =>
    total(
      values.find(({ ids }) => ids === build.map(({ id }) => id).join())!,
      counts
    )
  const swapped = worn.map((disc) => (disc.slotKey === '4' ? candidate : disc))
  expect(found).toHaveLength(1)
  const [result] = found
  if (result.kind !== 'exact') throw new Error('Expected a finished disc')
  expect(result.current / dealtBy(worn)).toBeCloseTo(1, 10)
  expect(result.value / dealtBy(swapped)).toBeCloseTo(1, 10)
})
