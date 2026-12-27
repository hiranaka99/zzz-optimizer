import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { objKeyMap } from '@genshin-optimizer/common/util'
import { type Progress, Solver } from '@genshin-optimizer/game-opt/solver'
import {
  allDiscSlotKeys,
  type CharacterKey,
  type DiscSetKey,
  type DiscSlotKey,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import type {
  ICachedDisc,
  StatFilter,
  StatFilterTag,
} from '@genshin-optimizer/zzz/db'
import {
  defaultOptConfig,
  initialCharacterData,
} from '@genshin-optimizer/zzz/db'
import { maxedDevWengine } from '@genshin-optimizer/zzz/db/devData'
import {
  calculatorForWengines,
  charTagMapNodeEntries,
  conditionalEntries,
  discsToTagMapNodeEntries,
  enemy,
  loadFormulaSheets,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import * as Ellen from '@genshin-optimizer/zzz/formula/meta/char/Ellen'
import { afterEach, beforeAll, expect, onTestFinished, test, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import { createOptimizeConfig } from './config'
import {
  type BuildSolver,
  type BuildSolverArgs,
  createBuildSolver,
  getEligibleEquipment,
  LIMIT_TOLERANCE,
} from './index'
import type { OptimizeRequest } from './request'
import { disc, rustDefault } from './solverTestUtils'

vi.mock('@genshin-optimizer/zzz/formula', async (original) => {
  const formula =
    await original<typeof import('@genshin-optimizer/zzz/formula')>()
  return {
    ...formula,
    calculatorForWengines: vi.fn(formula.calculatorForWengines),
  }
})

let solver: BuildSolver
afterEach(() => {
  solver.cancel()
  vi.unstubAllGlobals()
})
beforeAll(async () => {
  await loadFormulaSheets(['Anby'], [])
})

const engine = (id: string, key: Parameters<typeof maxedDevWengine>[0]) => ({
  ...maxedDevWengine(key),
  id,
})
const limit = (
  tag: StatFilterTag,
  value: number,
  change: Partial<StatFilter> = {}
): StatFilter => ({ tag, value, isMax: false, disabled: false, ...change })

const atk = { q: 'atk', qt: 'initial' } as const
const crit = { q: 'crit_', qt: 'final' } as const

const args = (change: Partial<BuildSolverArgs> = {}): BuildSolverArgs => ({
  characterKey: 'Anby',
  calc: zzzCalculatorWithEntries([
    ...teamData(['Anby']),
    ...withMember(
      'Anby',
      ...charTagMapNodeEntries({
        ...initialCharacterData('Anby'),
        level: 60,
        promotion: 5,
      })
    ),
  ]).withTag({ src: 'Anby', dst: 'Anby' }),
  target: [{ tag: own.common.count.sheet('AstralVoice').tag, multiplier: 1 }],
  statFilters: [],
  setFilter2: [],
  setFilter4: [],
  allowRainbow: true,
  wengines: [engine('engine', 'DemaraBatteryMarkII')],
  discsBySlot: objKeyMap(allDiscSlotKeys, (slot) => [
    disc(slot, 'BloodwingNocturne'),
    disc(slot, 'AstralVoice'),
  ]),
  numWorkers: 1,
  numOfBuilds: 1,
  ...change,
})

/** Answers each request with the next value, or leaves it running. */
function fakeWorker(...values: (number | undefined)[]) {
  const requests: OptimizeRequest[] = []
  const workers: FakeWorker[] = []
  class FakeWorker {
    terminate = vi.fn()
    onmessage?: (event: { data: unknown }) => void
    constructor(readonly url: URL) {
      workers.push(this)
    }
    postMessage(request: OptimizeRequest) {
      const value = values[requests.length]
      requests.push(request)
      if (value !== undefined) this.answer(value)
    }
    answer(value: number) {
      const builds = [{ ids: ['engine', ...'abcdef'], value }]
      this.onmessage?.({ data: { ty: 'result', builds } })
    }
  }
  vi.stubGlobal('Worker', FakeWorker)
  solver = createBuildSolver()
  return { requests, workers }
}

test('the configured coordinator starts lazily on the first search', async () => {
  const { workers } = fakeWorker(3)
  expect(workers).toHaveLength(0)
  await solver.findBuilds(args(), () => {})
  expect(workers).toHaveLength(1)
  expect(workers[0].url.pathname).toMatch(
    rustDefault ? /\/wasm\/coordinator\.mts$/ : /\/coordinator\.ts$/
  )
})

test('builds name their gear and keep the solver order for ties, with progress', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  solver = createBuildSolver()
  const query = args({
    wengines: [
      engine('second', 'DemaraBatteryMarkII'),
      engine('first', 'DemaraBatteryMarkII'),
    ],
    numOfBuilds: 5,
  })
  let progress: Progress | undefined
  const builds = await solver.findBuilds(query, (update) => {
    progress = update
  })
  expect(builds[0]).toEqual({
    wengineId: 'second',
    discIds: objKeyMap(allDiscSlotKeys, (slot) => `AstralVoice-${slot}`),
    value: 6,
  })
  const reference = new Solver(
    createOptimizeConfig({
      ...query,
      frames: query.target,
      setProgress: () => {},
    })!
  )
  expect(
    builds.map(({ wengineId, discIds, value }) => ({
      ids: [wengineId, ...allDiscSlotKeys.map((slot) => discIds[slot])],
      value,
    }))
  ).toEqual(await reference.results)
  expect(progress).toEqual({
    ...reference.progress,
    // Rust evaluates each six-disc build once for the two identical engines.
    ...(rustDefault && { computed: 64, skipped: 64 }),
    best: 6,
  })
})

test('the experimental coordinator handles Cancel, a fresh Search and Stop independently of the default', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const entry = pathToFileURL(
    join(__dirname, 'fixtures/alternateCoordinator.mts')
  )
  solver = createBuildSolver({
    experimentalBackend: () => new Worker(entry, { type: 'module' }),
  })
  const query = args()
  await expect(
    solver.findBuilds(query, () => solver.cancel())
  ).rejects.toMatchObject({ name: 'AbortError' })
  const result = await solver.findBuilds(query, () => solver.stop())
  expect(result).toMatchObject([{ value: 42 }])

  const standard = createBuildSolver()
  try {
    await expect(standard.findBuilds(query, () => {})).resolves.toMatchObject([
      { value: 6 },
    ])
  } finally {
    standard.cancel()
  }
})

test('Ellen’s default search pairs her best discs, though the game doesn’t recommend their set', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  solver = createBuildSolver()
  const key = 'Ellen'
  await loadFormulaSheets([key], ['DeepSeaVisitor'])
  const mainStats = { '4': 'crit_', '5': 'ice_dmg_', '6': 'atk_' } as const
  const piece = (
    slot: DiscSlotKey,
    setKey: DiscSetKey,
    upgrades: number
  ): ICachedDisc => ({
    ...disc(slot, setKey),
    ...(slot >= '4' && {
      mainStatKey: mainStats[slot as keyof typeof mainStats],
    }),
    substats: [{ key: 'crit_dmg_', upgrades }],
  })
  const discs = [
    ...(['1', '2', '3', '4'] as const).map((slot) =>
      piece(slot, 'WoodpeckerElectro', 1)
    ),
    ...(['5', '6'] as const).flatMap((slot) => [
      piece(slot, 'PolarMetal', 1),
      piece(slot, 'NotesFromTheChained', 3),
      // Better substats, but not a 2-piece that her defaults allow
      piece(slot, 'SwingJazz', 5),
    ]),
  ]
  const filters = defaultOptConfig(key)
  const builds = await solver.findBuilds(
    {
      characterKey: key,
      calc: zzzCalculatorWithEntries([
        ...teamData([key]),
        ...withMember(
          key,
          ...charTagMapNodeEntries({
            ...initialCharacterData(key),
            level: 60,
            promotion: 5,
          }),
          ...discsToTagMapNodeEntries([]),
          own.common.critMode.add('avg')
        ),
        enemy.common.def.add(953),
        enemy.common.unstun_.add(1),
      ]).withTag({ src: key, dst: key }),
      target: [{ tag: Ellen.formulas.standardDmgInst.tag, multiplier: 1 }],
      statFilters: filters.statFilters,
      setFilter2: filters.setFilter2,
      setFilter4: filters.setFilter4,
      allowRainbow: filters.allowRainbow,
      ...getEligibleEquipment(key, [key], [], filters, discs, [
        { ...engine('engine', 'DeepSeaVisitor'), location: key },
      ]),
      numWorkers: 1,
      numOfBuilds: filters.maxBuildsToShow,
    },
    () => {}
  )
  const pair = (setKey: DiscSetKey) =>
    objKeyMap(allDiscSlotKeys, (slot) =>
      slot >= '5' ? `${setKey}-${slot}` : `WoodpeckerElectro-${slot}`
    )
  expect(builds.map(({ discIds }) => discIds)).toEqual([
    pair('NotesFromTheChained'),
    pair('PolarMetal'),
  ])
  expect(builds[0].value).toBeGreaterThan(builds[1].value)
})

test('stopping asks the worker for its best builds, and only while it searches', async () => {
  const { requests, workers } = fakeWorker()
  solver.stop()
  const builds = solver.findBuilds(args(), () => {})
  await vi.waitFor(() => expect(requests).toHaveLength(1))
  solver.stop()
  expect(requests[1]).toEqual({ ty: 'stop' })
  workers[0].answer(3)
  expect((await builds)[0].value).toBe(3)
  solver.stop()
  expect(requests).toHaveLength(2)
})

test('Stop during sheet loading respects the selected coordinator', async () => {
  const { requests } = fakeWorker(3)
  const call = solver.findBuilds(args(), () => {})
  solver.stop()
  if (rustDefault) {
    await expect(call).resolves.toEqual([])
    expect(requests).toHaveLength(0)
    return
  }
  await expect(call).resolves.toMatchObject([{ value: 3 }])
  expect(requests).toHaveLength(1)
})

test('loads the sheets of W-Engines the team calculator does not know', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  solver = createBuildSolver()
  const query = args({
    target: [{ tag: own.base.atk.tag, multiplier: 1 }],
    wengines: [
      engine('weak', 'DemaraBatteryMarkII'),
      engine('strong', 'DeepSeaVisitor'),
    ],
  })
  const [best] = await solver.findBuilds(query, () => {})
  expect(best.wengineId).toBe('strong')
  expect(best.value).toBeGreaterThan(query.calc.compute(own.base.atk).val)
})

test('applies active stat limits and ignores disabled ones', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  solver = createBuildSolver()
  const impossible = limit(atk, 999999)
  const find = (statFilters: StatFilter[]) =>
    solver.findBuilds(args({ statFilters }), () => {})
  await expect(find([impossible])).resolves.toEqual([])
  await expect(find([{ ...impossible, disabled: true }])).resolves.toHaveLength(
    1
  )
})

test.each(['findBuilds', 'checkLimits'] as const)(
  'cancelling %s while sheets load rejects at once and never starts a worker',
  async (method) => {
    const { workers } = fakeWorker()
    let loaded!: () => void
    vi.mocked(calculatorForWengines).mockImplementationOnce(
      (calc) =>
        new Promise((resolve) => {
          loaded = () => resolve(calc)
        })
    )
    const query = args({ statFilters: [limit(atk, 1)] })
    const call = solver[method](query, () => {})
    solver.cancel()
    await expect(call).rejects.toThrow()
    loaded()
    await new Promise((resolve) => setTimeout(resolve))
    expect(workers).toHaveLength(0)
  }
)

test('cancelling a running search stops its worker, and the next one starts fresh', async () => {
  const { workers, requests } = fakeWorker()
  const first = solver.findBuilds(args(), () => {})
  await vi.waitFor(() => expect(requests).toHaveLength(1))
  solver.cancel()
  await expect(first).rejects.toThrow()
  expect(workers[0].terminate).toHaveBeenCalledOnce()

  const second = solver.findBuilds(args(), () => {})
  await vi.waitFor(() => expect(requests).toHaveLength(2))
  workers[0].answer(1)
  workers[1].answer(2)
  await expect(second).resolves.toMatchObject([{ value: 2 }])
})

test('a new call replaces one whose sheets are still loading', async () => {
  const { requests } = fakeWorker(7)
  const first = solver.findBuilds(args({ numOfBuilds: 1 }), () => {})
  const second = solver.findBuilds(args({ numOfBuilds: 2 }), () => {})
  await expect(first).rejects.toThrow()
  await expect(second).resolves.toMatchObject([{ value: 7 }])
  expect(requests.map((r) => r.numOfBuilds)).toEqual([2])
})

test('a limit check reuses the worker of the finished search', async () => {
  const { workers, requests } = fakeWorker(1, 1)
  const query = args({ statFilters: [limit(atk, 1)] })
  await solver.findBuilds(query, () => {})
  await solver.checkLimits(query)
  expect(requests).toHaveLength(2)
  expect(workers).toHaveLength(1)
  expect(workers[0].terminate).not.toHaveBeenCalled()
})

test('keeps the worker of a finished search for 30 seconds', async () => {
  vi.useFakeTimers()
  try {
    const { workers } = fakeWorker(1)
    await solver.findBuilds(args(), () => {})
    await vi.advanceTimersByTimeAsync(29_000)
    expect(workers[0].terminate).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(workers[0].terminate).toHaveBeenCalledOnce()
  } finally {
    vi.useRealTimers()
  }
})

/**
 * Prepares a search for a build of `characterKey` among `keys` and 2 pieces of
 * Bloodwing Nocturne. The returned function runs it for a minimum Energy Regen,
 * with a setting of the first W-Engine at `on`.
 */
async function energyRegenSearch(
  characterKey: CharacterKey,
  keys: WengineKey[]
) {
  vi.stubGlobal('Worker', SolverWorker)
  solver = createBuildSolver()
  await loadFormulaSheets([characterKey], [])
  const [key] = keys
  return (setting: string, on: number, minimum: number) =>
    solver.findBuilds(
      args({
        characterKey,
        calc: zzzCalculatorWithEntries([
          ...teamData([characterKey]),
          ...withMember(
            characterKey,
            ...charTagMapNodeEntries({
              ...initialCharacterData(characterKey),
              level: 60,
              promotion: 5,
            })
          ),
          conditionalEntries(key, characterKey, null)(setting, on),
        ]).withTag({ src: characterKey, dst: characterKey }),
        wengines: keys.map((key) => ({ ...engine(key, key), phase: 1 })),
        statFilters: [limit({ q: 'enerRegen', qt: 'final' }, minimum)],
      }),
      () => {}
    )
}

// Nicole has 1.56 Energy Regen at Core F. 2 pieces of Bloodwing Nocturne add 20%
// of it, and The Vault's own stat another 50%. In combat, Weeping Cradle adds 0.6
// and The Vault 0.5 at Phase 1 (#772).
// ZZZ 3.4:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1031.json#L80
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1031.json#L245-L250
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/equipment/34400.json#L4
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/13103.json#L17-L22
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/13103.json#L98
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/14121.json#L98
test.each([
  ['WeepingCradle', 'offField', 2.472],
  ['TheVault', 'ether_hit', 3.152],
] as const)(
  'a minimum Energy Regen counts what %s adds while its %s setting is on',
  async (key, setting, highest) => {
    const search = await energyRegenSearch('Nicole', [key, 'BashfulDemon'])
    const find = (on: number, minimum: number) => search(setting, on, minimum)
    await expect(find(1, highest - 0.01)).resolves.toMatchObject([
      { wengineId: key },
    ])
    await expect(find(1, highest + 0.01)).resolves.toEqual([])
    await expect(find(0, highest - 0.01)).resolves.toEqual([])
  }
)

// Anby has 1.2 Energy Regen, and Ben 1.56 at Core F. 2 pieces of Bloodwing
// Nocturne add 20% of it. The two W-Engines raise Energy Generation Rate (#773).
// ZZZ 3.4:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1011.json#L74
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1121.json#L75
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1121.json#L239-L244
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/equipment/34400.json#L4
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/13101.json#L98
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/13011.json#L98
test.each([
  ['Anby', 'DemaraBatteryMarkII', 'dodgeCounterOrAssistHit', 1.44],
  ['Ben', 'SpringEmbrace', 'when_attacked', 1.872],
] as const)(
  'a minimum Energy Regen for %s counts Bloodwing Nocturne, but not what %s adds',
  async (characterKey, key, setting, highest) => {
    const search = await energyRegenSearch(characterKey, [key])
    for (const on of [0, 1]) {
      await expect(search(setting, on, highest - 0.01)).resolves.toMatchObject([
        { wengineId: key },
      ])
      await expect(search(setting, on, highest + 0.01)).resolves.toEqual([])
    }
  }
)

test('names the limits no build reaches and how close builds come', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  solver = createBuildSolver()
  const query = args({ target: [{ tag: own.initial.atk.tag, multiplier: 1 }] })
  const [best] = await solver.findBuilds(query, () => {})
  const statFilters = [
    limit(atk, 1),
    limit(atk, 1, { disabled: true }),
    limit(atk, 999999),
    limit(atk, 1, { isMax: true }),
    limit(atk, 999999, { isMax: true }),
  ]
  const checks = await solver.checkLimits({ ...query, statFilters })
  expect(checks?.map(({ index, blocks }) => [index, blocks])).toEqual([
    [0, false],
    [2, true],
    [3, true],
    [4, false],
  ])
  for (const check of checks!) {
    expect(check.filter).toBe(statFilters[check.index])
    expect(check.reachable).toBeGreaterThan(1)
    if (!check.filter.isMax) expect(check.reachable).toBeCloseTo(best.value)
  }
})

test('gives no limits when the set rules already allow no build', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  solver = createBuildSolver()
  const query = args({
    setFilter4: ['SwingJazz'],
    statFilters: [limit(atk, 1)],
  })
  await expect(solver.checkLimits(query)).resolves.toBeUndefined()
})

// The solver keeps builds that reach its minimum, so blame nothing it accepts.
test.each([
  { tag: crit, value: 50, isMax: false, at: 0.5 },
  { tag: crit, value: 50, isMax: true, at: -0.5 },
  { tag: atk, value: 3000, isMax: false, at: 3000 },
  { tag: atk, value: 3000, isMax: true, at: -3000 },
])(
  'blames a limit exactly when the solver rejects it: $tag.q $value, max $isMax',
  async ({ tag, value, isMax, at }) => {
    const statFilters = [limit(tag, value, { isMax })]
    for (const [miss, blocks] of [
      [-LIMIT_TOLERANCE, false],
      [LIMIT_TOLERANCE / 2, false],
      [LIMIT_TOLERANCE * 2, true],
    ] as const) {
      const reached = at - miss
      const { requests } = fakeWorker(0, reached)
      await solver.findBuilds(args({ statFilters }), () => {})
      expect(reached < requests[0].minimum[1]).toBe(blocks)
      const [check] = (await solver.checkLimits(args({ statFilters })))!
      expect(check.blocks).toBe(blocks)
      expect(check.reachable).toBeCloseTo(value, 4)
    }
  }
)

test('cancelling between limits skips the remaining searches', async () => {
  const { requests } = fakeWorker(1)
  const check = solver.checkLimits(
    args({ statFilters: [limit(atk, 1), limit(crit, 1), limit(atk, 2)] })
  )
  await vi.waitFor(() => expect(requests).toHaveLength(2))
  solver.cancel()
  await expect(check).rejects.toThrow()
  await new Promise((resolve) => setTimeout(resolve))
  expect(requests).toHaveLength(2)
})

test('rejects with WorkerLoadError and drops the broken worker when the coordinator fails to load', async () => {
  const workers: FailingWorker[] = []
  class FailingWorker {
    terminate = vi.fn()
    onerror?: (event: Event) => void
    onmessage?: (event: { data: unknown }) => void
    constructor() {
      workers.push(this)
    }
    postMessage() {
      if (workers.length === 1) {
        queueMicrotask(() => this.onerror?.(new Event('error')))
        return
      }
      queueMicrotask(() =>
        this.onmessage?.({
          data: {
            ty: 'result',
            builds: [{ ids: ['engine', ...'abcdef'], value: 42 }],
          },
        })
      )
    }
  }
  vi.stubGlobal('Worker', FailingWorker)
  solver = createBuildSolver()

  await expect(solver.findBuilds(args(), () => {})).rejects.toMatchObject({
    name: 'WorkerLoadError',
  })
  expect(workers).toHaveLength(1)
  expect(workers[0].terminate).toHaveBeenCalledOnce()

  // A subsequent search spawns a fresh worker instead of reusing the broken one.
  const builds = await solver.findBuilds(args(), () => {})
  expect(workers).toHaveLength(2)
  expect(builds[0].value).toBe(42)

  // A runtime error on an already-loaded worker is not a load error.
  workers[1].postMessage = () => {
    queueMicrotask(() =>
      workers[1].onerror?.(
        new ErrorEvent('error', { message: 'unexpected crash' })
      )
    )
  }
  const crash = await solver
    .findBuilds(args(), () => {})
    .catch((error) => error)
  expect(crash).toBeInstanceOf(Error)
  expect((crash as Error).name).not.toBe('WorkerLoadError')
  expect((crash as Error).message).toBe('unexpected crash')
})

test('propagates a child solver worker load error from the coordinator', async () => {
  class ChildLoadFailWorker {
    terminate = vi.fn()
    onmessage?: (event: { data: unknown }) => void
    postMessage() {
      queueMicrotask(() =>
        this.onmessage?.({
          data: { ty: 'err', msg: 'Worker failed to load', load: true },
        })
      )
    }
  }
  vi.stubGlobal('Worker', ChildLoadFailWorker)
  solver = createBuildSolver()

  await expect(solver.findBuilds(args(), () => {})).rejects.toMatchObject({
    name: 'WorkerLoadError',
  })
})

async function pairedSolvers() {
  const { rustWasm } = await import('@genshin-optimizer/zzz/solver/wasm')
  vi.stubGlobal('Worker', SolverWorker)
  solver = createBuildSolver({ experimentalBackend: rustWasm })
  const ts = createBuildSolver()
  onTestFinished(ts.cancel)
  return { ts, rust: solver }
}

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM matches the TypeScript top N, exact score bits, gear order and total',
  async () => {
    const { ts, rust } = await pairedSolvers()
    const query = args({
      target: [
        {
          tag: own.common.count.sheet('AstralVoice').tag,
          multiplier: 1.0000000000000002,
        },
      ],
      wengines: [
        engine('second', 'DemaraBatteryMarkII'),
        engine('first', 'DemaraBatteryMarkII'),
      ],
      numOfBuilds: 9,
    })
    const expected = await ts.findBuilds(query, () => {})
    const updates: Progress[] = []
    const actual = await rust.findBuilds(query, (p) => updates.push(p))
    expect(actual).toHaveLength(9)
    expect(actual).toStrictEqual(expected)
    const final = updates.at(-1)!
    expect(final).toMatchObject({
      total: 128,
      remaining: 0,
      best: expected[0].value,
    })
    expect(final.computed + final.skipped).toBe(final.total)
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM reports unreachable minima and maxima and respects two-piece filters in rainbow Searches',
  async () => {
    const { ts, rust } = await pairedSolvers()
    const query = args({
      setFilter2: ['BloodwingNocturne'],
      statFilters: [
        limit(atk, 999999),
        limit(atk, 0, { isMax: true }),
        limit(crit, 1, { disabled: true }),
      ],
      numOfBuilds: 8,
    })
    const expected = await ts.checkLimits(query)
    expect(expected?.map(({ blocks }) => blocks)).toEqual([true, true])
    expect(await rust.checkLimits(query)).toStrictEqual(expected)
    let final: Progress | undefined
    expect(
      await rust.findBuilds(query, (p) => {
        final = p
      })
    ).toStrictEqual([])
    expect(final).toMatchObject({ total: 64, remaining: 0 })
    expect(final!.computed + final!.skipped).toBe(64)
    const active = {
      ...query,
      statFilters: [limit(atk, 999999, { isMax: true })],
    }
    const builds = await ts.findBuilds(active, () => {})
    expect(builds).toHaveLength(8)
    expect(await rust.findBuilds(active, () => {})).toStrictEqual(builds)
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM ranks all 4+2, distinct 4+1+1, five-piece and six-piece ties exactly once',
  async () => {
    const { ts, rust } = await pairedSolvers()
    const query = args({
      setFilter4: ['AstralVoice', 'AstralVoice'],
      discsBySlot: objKeyMap(allDiscSlotKeys, (slot) => [
        disc(slot, 'BloodwingNocturne'),
        disc(slot, 'AstralVoice'),
        disc(slot, 'ChaoticMetal'),
      ]),
      numOfBuilds: 100,
    })
    for (const allowRainbow of [true, false]) {
      const request = { ...query, allowRainbow }
      const expected = await ts.findBuilds(request, () => {})
      const updates: Progress[] = []
      const builds = await rust.findBuilds(request, (p) => updates.push(p))
      expect(builds).toStrictEqual(expected)
      // 15 choices of off-slots. Each allows two matched pairs or
      // four rainbow choices. A fifth match leaves one of six slots.
      const total = allowRainbow ? 15 * 4 + 6 * 2 + 1 : 15 * 2
      expect(builds).toHaveLength(total)
      expect(updates.at(-1)).toMatchObject({ total, remaining: 0 })
      for (const p of updates)
        expect(p.computed + p.skipped + p.remaining).toBe(total)
    }
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM scores separated W-Engine copies once and returns tied builds in inventory order',
  async () => {
    const { ts, rust } = await pairedSolvers()
    const wengines = [
      engine('z', 'DemaraBatteryMarkII'),
      engine('y', 'DeepSeaVisitor'),
      engine('b', 'DemaraBatteryMarkII'),
      engine('a', 'DeepSeaVisitor'),
    ]
    for (const allowRainbow of [true, false]) {
      for (const inventory of [wengines, [wengines[0], wengines[2]]]) {
        const query = args({
          wengines: inventory,
          allowRainbow,
          discsBySlot: objKeyMap(allDiscSlotKeys, (slot, i) => [
            disc(slot, i < 4 ? 'AstralVoice' : 'BloodwingNocturne'),
          ]),
          numOfBuilds: 4,
        })
        const expected = await ts.findBuilds(query, () => {})
        const updates: Progress[] = []
        const builds = await rust.findBuilds(query, (p) => updates.push(p))
        expect(builds).toStrictEqual(expected)
        expect(builds.map((b) => b.wengineId)).toEqual(
          inventory.map((w) => w.id)
        )
        expect(updates.at(-1)).toMatchObject({
          total: inventory.length,
          computed: inventory.length / 2,
          skipped: inventory.length / 2,
          remaining: 0,
        })
      }
    }
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM matches every ATK score across W-Engine levels, modifications, phases and copies',
  async () => {
    const { ts, rust } = await pairedSolvers()
    // The configurations and disc choices follow solver.test.ts's ATK
    // fixture. Both solvers load the same tables through the real sheets.
    const base = engine('base', 'DemaraBatteryMarkII')
    const query = args({
      target: [{ tag: own.final.atk.tag, multiplier: 1 }],
      wengines: [
        { ...base, id: 'weak', level: 1, modification: 0 },
        base,
        { ...base, id: 'phase', phase: 2 },
        { ...base, id: 'level', level: 50 },
        { ...base, id: 'mod', level: 50, modification: 4 },
        { ...base, id: 'copy' },
        engine('oven', 'SteamOven'),
      ],
      discsBySlot: objKeyMap(allDiscSlotKeys, (slot) => [
        {
          ...disc(slot, 'SwingJazz'),
          substats: [{ key: 'atk_' as const, upgrades: Number(slot) }],
        },
        disc(slot, 'HormonePunk'),
      ]),
      numOfBuilds: 500,
    })
    const all = await ts.findBuilds(query, () => {})
    expect(all).toHaveLength(7 * 64)
    expect(await rust.findBuilds(query, () => {})).toStrictEqual(all)
    query.statFilters = [limit({ q: 'atk', qt: 'final' }, all[100].value)]
    query.setFilter4 = ['SwingJazz']
    for (const allowRainbow of [true, false]) {
      const request = { ...query, allowRainbow }
      const expected = await ts.findBuilds(request, () => {})
      expect(expected.length).toBeGreaterThan(0)
      expect(await rust.findBuilds(request, () => {})).toStrictEqual(expected)
    }
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM resets specialized graphs and high cutoffs across worker counts',
  async () => {
    const { ts, rust } = await pairedSolvers()
    const inventory = args({
      setFilter4: ['AstralVoice'],
      wengines: [
        engine('z', 'DemaraBatteryMarkII'),
        engine('a', 'SteamOven'),
        engine('copy', 'DemaraBatteryMarkII'),
      ],
      discsBySlot: objKeyMap(allDiscSlotKeys, (slot) => [
        disc(slot, 'BloodwingNocturne'),
        disc(slot, 'AstralVoice'),
        disc(slot, 'ChaoticMetal'),
      ]),
      numOfBuilds: 9,
    })
    const targets = [
      own.final.atk.tag,
      own.common.count.sheet('BloodwingNocturne').tag,
    ]
    for (const numWorkers of [4, 2, 1, 3]) {
      for (const tag of targets) {
        const query = { ...inventory, target: [{ tag, multiplier: 1 }] }
        const expected = await ts.findBuilds(query, () => {})
        const progress: Progress[] = []
        const builds = await rust.findBuilds({ ...query, numWorkers }, (p) =>
          progress.push(p)
        )
        expect(builds).toHaveLength(9)
        expect(builds).toStrictEqual(expected)
        expect(progress.at(-1)).toMatchObject({
          remaining: 0,
          total: 3 * 73,
          best: expected[0].value,
        })
        for (const p of progress)
          expect(p.computed + p.skipped + p.remaining).toBe(p.total)
      }
    }
  }
)

function observedSolver() {
  const events: string[] = []
  const entry = pathToFileURL(
    join(__dirname, 'fixtures/observedCoordinator.mts')
  )
  solver = createBuildSolver({
    experimentalBackend() {
      const worker = new SolverWorker(entry)
      worker.on('message', (data) => {
        if (data.event) events.push(data.event)
      })
      worker.on('exit', () => events.push('exit'))
      return worker as unknown as Worker
    },
  })
  return events
}

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM distributes the seeded engines and rainbow Search across eight children',
  async () => {
    const { benchmarkSearches } = await import('../benchmarkSearches.js')
    const { inventory } = await import('../benchmarkInventory.js')
    const query = {
      ...(await benchmarkSearches())['engines, rainbow'],
      discsBySlot: inventory(300),
      numWorkers: 8,
      numOfBuilds: 5,
    }
    const events = observedSolver()
    vi.stubEnv('ZZZ_WASM_TEST', 'parallel')
    vi.stubGlobal('Worker', SolverWorker)
    const ts = createBuildSolver()
    try {
      const expected = await ts.findBuilds(query, () => {})
      expect(await solver.findBuilds(query, () => {})).toStrictEqual(expected)
      expect(events.filter((e) => e === 'scored')).toHaveLength(8)
    } finally {
      vi.unstubAllEnvs()
      ts.cancel()
    }
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM reuses children and compilation until the 30 second idle timeout',
  async () => {
    const events = observedSolver()
    const query = args({ numWorkers: 3, numOfBuilds: 5 })
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      const expected = await solver.findBuilds(query, () => {})
      expect(events).toEqual(['compile', 'worker', 'worker', 'worker'])
      await vi.advanceTimersByTimeAsync(29_000)
      expect(await solver.findBuilds(query, () => {})).toStrictEqual(expected)
      expect(events).toEqual(['compile', 'worker', 'worker', 'worker'])
      await vi.advanceTimersByTimeAsync(30_000)
    } finally {
      vi.useRealTimers()
    }
    await vi.waitFor(() => expect(events.at(-1)).toBe('exit'))
    expect(await solver.findBuilds(query, () => {})).toHaveLength(5)
    expect(events.filter((e) => e === 'compile')).toHaveLength(2)
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM stops while compilation is still pending',
  async () => {
    vi.stubEnv('ZZZ_WASM_TEST', 'pending')
    try {
      const events = observedSolver()
      const progress: Progress[] = []
      const call = solver.findBuilds(args(), (p) => progress.push(p))
      await vi.waitFor(() => expect(events).toContain('compile'))
      solver.stop()
      await expect(call).resolves.toEqual([])
      expect(progress).toEqual([
        { total: 0, remaining: 0, computed: 0, skipped: 0, failed: 0 },
      ])
      await expect(solver.findBuilds(args(), () => {})).resolves.toMatchObject([
        { value: 6 },
      ])
      expect(events).toEqual(['compile', 'worker'])
    } finally {
      vi.unstubAllEnvs()
    }
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM retries compilation if it failed after Stop',
  async () => {
    vi.stubEnv('ZZZ_WASM_TEST', 'pending-failure')
    try {
      const events = observedSolver()
      const call = solver.findBuilds(args(), () => {})
      await vi.waitFor(() => expect(events).toContain('compile'))
      solver.stop()
      await expect(call).resolves.toEqual([])
      await vi.waitFor(() => expect(events).toContain('failed'))
      await expect(solver.findBuilds(args(), () => {})).resolves.toMatchObject([
        { value: 6 },
      ])
      expect(events).toEqual(['compile', 'failed', 'compile', 'worker'])
    } finally {
      vi.unstubAllEnvs()
    }
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM stops while loading sheets and never dispatches that Search',
  async () => {
    const events = observedSolver()
    let release!: () => void
    vi.mocked(calculatorForWengines).mockImplementationOnce(
      (calc) =>
        new Promise((resolve) => {
          release = () => resolve(calc)
        })
    )
    const call = solver.findBuilds(args(), () => {})
    solver.stop()
    await expect(call).resolves.toEqual([])
    release()
    expect(events).toEqual([])
  }
)

function longSearch() {
  return args({
    numWorkers: 3,
    numOfBuilds: 32,
    discsBySlot: objKeyMap(allDiscSlotKeys, (slot) =>
      Array.from({ length: 24 }, (_, i) => ({
        ...disc(slot, 'AstralVoice'),
        id: `${slot}-${i}`,
      }))
    ),
  })
}

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM stops scoring cooperatively, drains partial scores and reuses the children',
  async () => {
    const events = observedSolver()
    const progress: Progress[] = []
    const builds = await solver.findBuilds(longSearch(), (p) => {
      progress.push(p)
      if (p.best !== undefined) solver.stop()
    })
    expect(builds).toHaveLength(32)
    const last = progress.at(-1)!
    expect(last.best).toBe(builds[0].value)
    expect(last.remaining).toBeGreaterThan(0)
    expect(last.computed + last.remaining + last.skipped).toBe(24 ** 6)
    await vi.waitFor(() =>
      expect(events.filter((e) => e === 'stopped')).toHaveLength(3)
    )
    const next = await solver.findBuilds(args({ numWorkers: 3 }), () => {})
    expect(next).toMatchObject([
      { value: 6, discIds: { '1': 'AstralVoice-1' } },
    ])
    expect(events.filter((e) => e === 'worker')).toHaveLength(3)
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM rejects a coordinator script startup failure as a load error',
  async () => {
    const { rustWasm } = await import('@genshin-optimizer/zzz/solver/wasm')
    vi.stubGlobal(
      'Worker',
      class {
        constructor() {
          throw new Error('Coordinator blocked')
        }
      }
    )
    solver = createBuildSolver({ experimentalBackend: rustWasm })
    await expect(solver.findBuilds(args(), () => {})).rejects.toMatchObject({
      name: 'WorkerLoadError',
      message: 'Coordinator blocked',
    })
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1').each(['cancel', 'replace'])(
  'Rust WASM %s ends the running worker tree and isolates the next Search',
  async (action) => {
    const events = observedSolver()
    let replacement: Promise<unknown> | undefined
    const snapshots: Progress[] = []
    const next = () =>
      solver.findBuilds(args({ numWorkers: 2 }), (p) => snapshots.push(p))
    const pending = solver.findBuilds(longSearch(), (p) => {
      if (!p.computed) return
      if (action === 'cancel') solver.cancel()
      else replacement = next()
    })
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    await expect(replacement ?? next()).resolves.toMatchObject([{ value: 6 }])
    await vi.waitFor(() => expect(events).toContain('exit'))
    expect(events.filter((e) => e === 'compile')).toHaveLength(2)
    expect(snapshots.every((p) => p.total === 64)).toBe(true)
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1').each([
  ['script', 'WorkerLoadError'],
  ['compile', 'WorkerLoadError'],
  ['module', 'WorkerLoadError'],
  ['runtime', 'Error'],
])('Rust WASM reports a %s failure as %s and recovers', async (fault, name) => {
  const events = observedSolver()
  vi.stubEnv('ZZZ_WASM_TEST', fault)
  try {
    await expect(
      solver.findBuilds(args({ numWorkers: 2 }), () => {})
    ).rejects.toMatchObject({ name })
  } finally {
    vi.unstubAllEnvs()
  }
  await vi.waitFor(() => expect(events).toContain('exit'))
  await expect(solver.findBuilds(args(), () => {})).resolves.toMatchObject([
    { value: 6 },
  ])
})

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM ignores a late failure arriving through a reused child port',
  async () => {
    observedSolver()
    vi.stubEnv('ZZZ_WASM_TEST', 'late')
    try {
      const expected = await solver.findBuilds(args(), () => {})
      expect(await solver.findBuilds(args(), () => {})).toStrictEqual(expected)
    } finally {
      vi.unstubAllEnvs()
    }
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM rejects if the child port fails while sending Stop',
  async () => {
    observedSolver()
    vi.stubEnv('ZZZ_WASM_TEST', 'stop')
    try {
      await expect(
        solver.findBuilds(longSearch(), (p) => {
          if (p.computed) solver.stop()
        })
      ).rejects.toThrow('Child unavailable')
    } finally {
      vi.unstubAllEnvs()
    }
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM shares one large 4+2 group and keeps the first inventory ties',
  async () => {
    const events = observedSolver()
    const size = 12
    const query = args({
      allowRainbow: false,
      setFilter4: ['AstralVoice'],
      numWorkers: 4,
      numOfBuilds: size,
      discsBySlot: objKeyMap(allDiscSlotKeys, (slot, index) =>
        Array.from({ length: size }, (_, i) => ({
          ...disc(slot, index < 4 ? 'AstralVoice' : 'BloodwingNocturne'),
          id: `${slot}-${i}`,
        }))
      ),
    })
    let last: Progress | undefined
    const builds = await solver.findBuilds(query, (p) => {
      last = p
    })
    expect(events.filter((e) => e === 'worker').length).toBeGreaterThan(1)
    expect(last).toMatchObject({ total: size ** 6, remaining: 0, best: 4 })
    expect(last!.computed + last!.skipped).toBe(size ** 6)
    expect(builds).toStrictEqual(
      Array.from({ length: size }, (_, i) => ({
        value: 4,
        wengineId: 'engine',
        discIds: objKeyMap(
          allDiscSlotKeys,
          (slot) => `${slot}-${slot === '6' ? i : 0}`
        ),
      }))
    )
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM ignores a queued coordinator failure after cancellation',
  async () => {
    const { rustWasm } = await import('@genshin-optimizer/zzz/solver/wasm')
    vi.stubGlobal('Worker', SolverWorker)
    let worker!: Worker
    solver = createBuildSolver({
      experimentalBackend: () => (worker = rustWasm()),
    })
    let fail!: () => void
    const first = solver.findBuilds(longSearch(), () => {
      const queued = worker.onerror!.bind(worker)
      fail = () => queued(new ErrorEvent('error', { message: 'Late event' }))
      solver.cancel()
    })
    await expect(first).rejects.toMatchObject({ name: 'AbortError' })
    await expect(
      solver.findBuilds(args(), () => fail())
    ).resolves.toMatchObject([{ value: 6 }])
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM can stop before a cold child delivers its first reply',
  async () => {
    const events = observedSolver()
    vi.stubEnv('ZZZ_WASM_TEST', 'loading')
    try {
      const result = await solver.findBuilds(args(), () => solver.stop())
      expect(result).toEqual([])
      expect(events).toContain('worker')
    } finally {
      vi.unstubAllEnvs()
    }
  }
)

test.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM rejects worker counts that would wrap to zero at the WASM boundary',
  async () => {
    observedSolver()
    await expect(
      solver.findBuilds(args({ numWorkers: 2 ** 32 }), () => {})
    ).rejects.toThrow('Worker count')
  }
)
