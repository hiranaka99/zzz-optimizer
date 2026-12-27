import type { Progress } from '@genshin-optimizer/game-opt/solver'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import {
  type StatFilter,
  type StatFilterTag,
  StatFilterTagToTag,
} from '@genshin-optimizer/zzz/db'
import { Read, type Tag } from '@genshin-optimizer/zzz/formula'
import { beforeAll, expect, test, vi } from 'vitest'
import type { BuildSolverArgs, SolvedBuild } from './index'
import type { OptimizeRequest } from './request'
import { solverPerTest } from './solverTestUtils'
import {
  allBuilds,
  engine,
  loadSquadSheets,
  otherEngine,
  searchArgs,
  severalHits,
  squad,
  support,
  targetTotal,
} from './supportForDealerTestUtils'

const anomProf: StatFilterTag = { q: 'anomProf', qt: 'final' }
const def: StatFilterTag = { q: 'def', qt: 'final' }
const atk: StatFilterTag = { q: 'atk', qt: 'initial' }
const iceDmg: StatFilterTag = { q: 'dmg_', qt: 'final', attribute: 'ice' }
const enerRegen: StatFilterTag = { q: 'enerRegen', qt: 'final' }

type Target = BuildSolverArgs['target']
type Known = {
  /** Of the W-Engine and the discs */
  ids: string
  sets: Record<string, number>
  hit: number
  stat: (tag: StatFilterTag) => number
}

/** What the calculator of the sheets says about every build with a W-Engine. */
const calculators = new Map<string, ReturnType<typeof squad>[]>()
function every(target: Target, wengine = engine): Known[] {
  let calcs = calculators.get(wengine.id)
  if (!calcs)
    calculators.set(
      wengine.id,
      (calcs = allBuilds.map((build) => squad(build, { wengine })))
    )
  return calcs.map((calc, i) => {
    const sets: Known['sets'] = {}
    for (const { setKey } of allBuilds[i])
      sets[setKey] = (sets[setKey] ?? 0) + 1
    return {
      ids: [wengine, ...allBuilds[i]].map(({ id }) => id).join(),
      sets,
      hit: targetTotal(calc, target),
      stat: (tag) =>
        calc.compute(new Read(StatFilterTagToTag(tag), undefined)).val,
    }
  })
}
beforeAll(loadSquadSheets)
const idOf = ({ wengineId, discIds }: SolvedBuild) =>
  [wengineId, ...allDiscSlotKeys.map((slot) => discIds[slot])].join()

const solver = solverPerTest()

const search = (
  args: Partial<BuildSolverArgs>,
  onProgress: (progress: Progress) => void = () => {}
) =>
  solver().findBuilds({ ...searchArgs(), numOfBuilds: 5, ...args }, onProgress)

/**
 * The best builds in the order to expect: hits that agree in 9 digits deal the
 * same, and then the second stat decides.
 */
function best(builds: Known[], second: StatFilterTag, count: number) {
  const top = Math.max(...builds.map(({ hit }) => hit))
  const digits = (value: number) => Number((value / top).toFixed(9))
  return [...builds]
    .sort(
      (a, b) => digits(b.hit) - digits(a.hit) || b.stat(second) - a.stat(second)
    )
    .slice(0, count)
}

/** Builds that are equal in both can come in any order. */
function expectBest(
  found: SolvedBuild[],
  builds: Known[],
  second: StatFilterTag,
  count = 5
) {
  const expected = best(builds, second, count)
  expect(found).toHaveLength(expected.length)
  const byIds = new Map(builds.map((build) => [build.ids, build]))
  found.forEach((result, i) => {
    const { value, secondValue } = result
    const build = byIds.get(idOf(result))!
    expect(build).toBeDefined()
    expect(value / expected[i].hit).toBeCloseTo(1, 10)
    expect(value / build.hit).toBeCloseTo(1, 10)
    expect(secondValue! / expected[i].stat(second)).toBeCloseTo(1, 10)
    expect(secondValue! / build.stat(second)).toBeCloseTo(1, 10)
  })
}

const tiesOf = (builds: Known[]) => {
  const top = Math.max(...builds.map(({ hit }) => hit))
  return builds.filter(({ hit }) => hit > top * (1 - 1e-9))
}

test.each([
  ['one hit', severalHits.slice(0, 1)],
  ['several hits', severalHits],
])(
  'of the builds with the most of %s, the one with the highest second stat is first',
  async (_, target) => {
    const builds = every(target)
    // More of them deal the most than are asked for, and differ in the stat.
    const ties = tiesOf(builds)
    expect(ties.length).toBeGreaterThan(20)
    expect(
      new Set(ties.map(({ stat }) => stat(anomProf))).size
    ).toBeGreaterThan(5)
    expectBest(await search({ target, secondStat: anomProf }), builds, anomProf)
  },
  60000
)

test.each([
  ['very large hits', 1e9],
  ['even larger ones', 1e15],
  ['very small ones', 1e-6],
])(
  'the best hit is the same with and without a second stat, for %s',
  async (_, factor) => {
    const target = severalHits.map((frame) => ({
      ...frame,
      multiplier: frame.multiplier * factor,
    }))
    const [without] = await search({ target })
    expect(without).not.toHaveProperty('secondValue')
    const builds = every(target)
    const found = await search({ target, secondStat: anomProf })
    expect(found[0].value / without.value).toBeCloseTo(1, 13)
    expectBest(found, builds, anomProf)
  },
  60000
)

test('fills the list with the next best hits if few builds have the best one', async () => {
  const builds = every(severalHits)
  const ties = tiesOf(builds).length
  const numOfBuilds = ties + 40
  const progress: Progress[] = []
  const found = await search({ secondStat: anomProf, numOfBuilds }, (update) =>
    progress.push(update)
  )
  expectBest(found.slice(0, ties), builds, anomProf, ties)
  const hits = best(builds, anomProf, numOfBuilds).map(({ hit }) => hit)
  found.forEach(({ value }, i) => {
    expect(value / hits[i]).toBeCloseTo(1, 10)
  })
  // Some of the next best ones tie as well, and are in order.
  const rest = found.slice(ties)
  const equal = rest.flatMap(({ value, secondValue }, i) =>
    rest[i + 1] && value / rest[i + 1].value - 1 < 1e-9
      ? [secondValue! - rest[i + 1].secondValue!]
      : []
  )
  expect(equal.some((more) => more > 0)).toBe(true)
  expect(equal.every((more) => more > -1e-9)).toBe(true)
  expect(progress.at(-1)).toMatchObject({ remaining: 0 })
}, 60000)

test('gives fewer builds if the limits allow no more', async () => {
  const builds = every(severalHits)
  const most = Math.max(...builds.map(({ stat }) => stat(anomProf)))
  const legal = builds.filter(({ stat }) => stat(anomProf) > most - 1)
  expect(legal.length).toBeLessThan(5)
  expectBest(
    await search({ secondStat: def, statFilters: [limit(anomProf, most - 1)] }),
    legal,
    def
  )
}, 60000)

const limit = (
  tag: StatFilterTag,
  value: number,
  isMax = false
): StatFilter => ({ tag, value, isMax, disabled: false })

test.each<[string, StatFilterTag, StatFilter[]]>([
  ['another stat', anomProf, [limit(def, 1000, true)]],
  ['the least of the second stat', anomProf, [limit(anomProf, 250)]],
  ['the most of the second stat', anomProf, [limit(anomProf, 200, true)]],
  [
    'both sides of the second stat, and another',
    anomProf,
    [limit(anomProf, 160), limit(anomProf, 190, true), limit(atk, 2800, true)],
  ],
  ['a DMG Bonus', iceDmg, [limit(iceDmg, 30, true)]],
  // Then no build reaches the cap of the buff.
  ['what the hit needs', anomProf, [limit(atk, 2400, true)]],
])(
  'keeps to a limit on %s in both steps',
  async (_, second, statFilters) => {
    const builds = every(severalHits)
    const legal = builds.filter(({ stat }) =>
      statFilters.every(({ tag, value, isMax }) => {
        const has = stat(tag) * (tag.q === 'dmg_' ? 100 : 1)
        return isMax ? has <= value + 1e-6 : has >= value - 1e-6
      })
    )
    expect(legal.length).toBeGreaterThan(5)
    // Unless it only asks for more, it rules out what would be first without it.
    const [free] = best(builds, second, 1)
    expect(legal.includes(free)).toBe(statFilters.every(({ isMax }) => !isMax))
    const found = await search({ secondStat: second, statFilters })
    expect(found).toHaveLength(5)
    const count = Math.min(5, tiesOf(legal).length)
    expectBest(found.slice(0, count), legal, second, count)
    const ids = legal.map(({ ids }) => ids)
    for (const build of found.map(idOf)) expect(ids).toContain(build)
  },
  60000
)

test('takes the DMG Bonus of one attribute as the second stat', async () => {
  const builds = every(severalHits)
  const ties = tiesOf(builds).map(({ stat }) => stat(iceDmg))
  expect(new Set(ties).size).toBeGreaterThan(1)
  const found = await search({ secondStat: iceDmg })
  expectBest(found, builds, iceDmg)
  expect(found[0].secondValue).toBeCloseTo(Math.max(...ties), 10)
}, 60000)

test.each<[string, Partial<BuildSolverArgs>, (sets: number[]) => boolean]>([
  // Four of one set and two of another
  ['4p + 2p only', { allowRainbow: false }, ([a, b]) => a === 4 && b === 2],
  ['a 4p set', { setFilter4: ['AstralVoice'] }, ([, , astral]) => astral >= 4],
])(
  'finds the best of the builds with %s',
  async (_, args, allowed) => {
    const builds = every(severalHits).filter(({ sets }) => {
      const counts = Object.values(sets).sort((a, b) => b - a)
      return allowed([counts[0], counts[1] ?? 0, sets['AstralVoice'] ?? 0])
    })
    const count = Math.min(5, tiesOf(builds).length)
    expect(count).toBeGreaterThan(1)
    const found = await search({ ...args, secondStat: anomProf })
    expect(found).toHaveLength(5)
    expectBest(found.slice(0, count), builds, anomProf, count)
  },
  60000
)

test('chooses between W-Engines by the second stat too', async () => {
  const builds = [engine, otherEngine].flatMap((wengine) =>
    every(severalHits, wengine)
  )
  const found = await search({
    secondStat: def,
    wengines: [engine, otherEngine],
  })
  expectBest(found, builds, def)
}, 60000)

test('never puts a build first that deals less, even by very little', async () => {
  // Her DEF adds next to nothing, so many builds are nearly the same. Those with
  // the most Anomaly Proficiency have less of it.
  const defTag: Tag = { ...StatFilterTagToTag(def), src: support, dst: support }
  const target: Target = [...severalHits, { tag: defTag, multiplier: 1e-7 }]
  const builds = every(target)
  const [most] = [...builds].sort((a, b) => b.hit - a.hit)
  const near = builds.filter(({ hit }) => hit > most.hit * (1 - 1e-9))
  expect(near.length).toBeGreaterThan(20)
  const [tempting] = [...near].sort(
    (a, b) => b.stat(anomProf) - a.stat(anomProf)
  )
  expect(tempting.stat(anomProf)).toBeGreaterThan(most.stat(anomProf))
  expect(tempting.hit).toBeLessThan(most.hit)
  const [first] = await search({ target, secondStat: anomProf })
  expect(idOf(first)).toBe(most.ids)
}, 60000)

test('leaves builds that are equal in both in the order of the gear', async () => {
  const without = await search({ numOfBuilds: 10 })
  // No build of this inventory changes her Energy Regen.
  const found = await search({ secondStat: enerRegen, numOfBuilds: 10 })
  const gear = (builds: SolvedBuild[]) =>
    builds.map(({ wengineId, discIds }) => ({ wengineId, discIds }))
  expect(new Set(found.map(({ secondValue }) => secondValue)).size).toBe(1)
  expect(gear(found)).toEqual(gear(without))
}, 60000)

test('says what each hit adds next to the second stat', async () => {
  const [first] = await search({
    hitFrames: severalHits,
    secondStat: anomProf,
  })
  expect(first.hitValues).toHaveLength(2)
  const total = first.hitValues!.reduce((sum, value) => sum + value)
  expect(total / first.value).toBeCloseTo(1, 12)
})

test('shows one progress for both steps, with the best hit', async () => {
  const seen: Progress[] = []
  const [first] = await search({ secondStat: anomProf }, (progress) =>
    seen.push(progress)
  )
  const done = seen.map(({ computed, skipped, remaining, total }) => {
    expect(computed + skipped + remaining).toBe(total)
    return (computed + skipped) / total
  })
  expect(done).toEqual([...done].sort((a, b) => a - b))
  expect(done.at(-1)).toBe(1)
  // Both go through all of them.
  expect(seen.at(-1)!.total).toBe(2 * 3 ** 6)
  expect(seen.at(-1)!.best! / first.value).toBeCloseTo(1, 12)
}, 60000)

test('checks which limits rule out every build as without a second stat', async () => {
  const statFilters = [limit(def, 700), limit(anomProf, 99999)]
  const args = { ...searchArgs(), statFilters, numOfBuilds: 5 }
  const without = await solver().checkLimits(args)
  expect(without?.map(({ blocks }) => blocks)).toEqual([false, true])
  // The page passes the arguments of its search.
  const query = { ...args, secondStat: anomProf }
  await expect(solver().findBuilds(query, () => {})).resolves.toEqual([])
  await expect(solver().checkLimits(query)).resolves.toEqual(without)
}, 60000)

/** A worker that only answers when a test says so. */
function fakeWorker() {
  const requests: OptimizeRequest[] = []
  const stops: number[] = []
  let worker!: { onmessage?: (event: { data: unknown }) => void }
  vi.stubGlobal(
    'Worker',
    class {
      onmessage?: (event: { data: unknown }) => void
      terminate = vi.fn()
      constructor() {
        worker = this
      }
      postMessage(request: OptimizeRequest | { ty: 'stop' }) {
        if (request.ty === 'stop') stops.push(requests.length)
        else requests.push(request)
      }
    }
  )
  const send = (data: unknown) => worker.onmessage?.({ data })
  return {
    requests,
    stops,
    /** Reports how far the current step is, and what it found if it ends. */
    async step(number: number, done: number, builds?: Known[]) {
      await vi.waitFor(() => expect(requests).toHaveLength(number))
      const counts = { computed: done, failed: 0, skipped: 0 }
      send({ ty: 'progress', ...counts, remaining: 100 - done, total: 100 })
      if (builds)
        send({
          ty: 'result',
          builds: builds.map(({ ids, hit, stat }) => ({
            ids: ids.split(','),
            value: number === 1 ? hit : stat(anomProf),
          })),
        })
    },
  }
}

/** Ties with little of the stat, one with the most, and builds that deal less. */
function known() {
  const builds = every(severalHits)
  const ties = tiesOf(builds).sort(
    (a, b) => b.stat(anomProf) - a.stat(anomProf)
  )
  const lower = builds
    .filter((build) => !ties.includes(build))
    .sort((a, b) => b.hit - a.hit)
  return { most: ties[0], ties: ties.slice(-3), lower }
}

test('stopping the first step keeps what it found, in order, without the second', async () => {
  const { requests, stops, step } = fakeWorker()
  const { ties, lower } = known()
  let last: Progress | undefined
  const found = search({ secondStat: anomProf }, (progress) => {
    last = progress
  })
  await step(1, 30)
  solver().stop()
  expect(stops).toEqual([1])
  await step(1, 40, [ties[2], ties[0], ties[1], lower[0]])
  expect((await found).map(idOf)).toEqual(
    [...ties, lower[0]].map(({ ids }) => ids)
  )
  expect(requests).toHaveLength(1)
  expect(last?.remaining).toBeGreaterThan(0)
})

test('stopping between the steps counts as stopped too', async () => {
  const { requests, step } = fakeWorker()
  const { ties } = known()
  let last: Progress | undefined
  const found = search({ secondStat: anomProf, numOfBuilds: 3 }, (progress) => {
    last = progress
  })
  // The first step ends before it hears about the stop.
  await step(1, 40)
  solver().stop()
  await step(1, 100, ties)
  expect(await found).toHaveLength(3)
  expect(requests).toHaveLength(1)
  expect(last?.remaining).toBeGreaterThan(0)
})

test('stopping the second step keeps what both found', async () => {
  const { stops, step } = fakeWorker()
  const { most, ties } = known()
  let last: Progress | undefined
  const found = search({ secondStat: anomProf, numOfBuilds: 3 }, (progress) => {
    last = progress
  })
  await step(1, 100, ties)
  await step(2, 10)
  solver().stop()
  expect(stops).toEqual([2])
  await step(2, 20, [most])
  expect((await found).map(idOf)).toEqual(
    [most, ties[0], ties[1]].map(({ ids }) => ids)
  )
  expect(last?.remaining).toBeGreaterThan(0)
})

test('cancelling the second step gives nothing', async () => {
  const { requests, step } = fakeWorker()
  const found = search({ secondStat: anomProf, numOfBuilds: 3 })
  await step(1, 100, known().ties)
  await step(2, 10)
  solver().cancel()
  await expect(found).rejects.toThrow()
  expect(requests).toHaveLength(2)
})

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM matches the two-pass teammate Search and hit values',
  async () => {
    const { expectWasmParity } = await import('./wasmParityTestUtils.js')
    await expectWasmParity({
      ...searchArgs(),
      numWorkers: 1,
      numOfBuilds: 5,
      secondStat: enerRegen,
      hitFrames: severalHits,
    })
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM reads W-Engine tables across configurations and keeps the original copy order',
  async () => {
    const { expectWasmParity } = await import('./wasmParityTestUtils.js')
    await expectWasmParity({
      ...searchArgs(),
      numWorkers: 1,
      numOfBuilds: 8,
      wengines: [engine, otherEngine, { ...engine, id: 'copy' }],
    })
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM matches grouped teammate hits and the Second stat under both set rules',
  async () => {
    const { expectWasmParity } = await import('./wasmParityTestUtils.js')
    for (const allowRainbow of [true, false])
      await expectWasmParity({
        ...searchArgs(),
        allowRainbow,
        setFilter4: ['AstralVoice'],
        wengines: allowRainbow
          ? [engine]
          : [engine, otherEngine, { ...engine, id: 'copy' }],
        numWorkers: 1,
        numOfBuilds: 5,
        secondStat: enerRegen,
        hitFrames: severalHits,
      })
  }
)
