import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { objKeyMap, WorkerLoadError } from '@genshin-optimizer/common/util'
import type { Progress } from '@genshin-optimizer/game-opt/solver'
import {
  allDiscSlotKeys,
  type CharacterKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  type FilterField,
  initialWengine,
  type OptConfig,
  type StatFilter,
  type TargetHit,
  ZzzDatabase,
  importZOOD,
} from '@genshin-optimizer/zzz/db'
import type { Calculator } from '@genshin-optimizer/zzz/formula'
import {
  type BuildSolver,
  getEligibleEquipment,
  type LimitCheck,
  type SolvedBuild,
} from '@genshin-optimizer/zzz/solver'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { rejectStorageWrite } from '../../../../tools/testing/rejectStorageWrite'
import { createSearch, type SearchInputs, type StopReason } from './search'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

const agent = 'Anby'
const hit = {
  sheet: 'Anby',
  name: 'BasicAttackTurboVolt_0',
  dim: 'standardDmg',
} as const
const other = { ...hit, name: 'ChainAttackElectroEngine_0' } as const
const several = [
  { ref: hit, count: 12 },
  { ref: other, count: 1.5 },
]
/** Two entries of the same hit, and one more */
const mixed: TargetHit[] = [
  { ref: hit, count: 2, stunned: true },
  { ref: hit, count: 2, stunned: false },
  { ref: other, count: 1, stunned: true },
]
const limit = (change: Partial<StatFilter> = {}): StatFilter => ({
  tag: { q: 'hp', qt: 'final' },
  value: 1000,
  isMax: false,
  disabled: false,
  ...change,
})

/** Keeps to the solver's contract, but answers only when a test says so. */
function fakeSolver() {
  type Call<T> = { resolve: (value: T) => void; reject: (e: unknown) => void }
  let current: Call<never> | undefined
  const cancel = () => {
    current?.reject('cancelled')
    current = undefined
  }
  const begin = <T>(calls: Call<T>[]) =>
    new Promise<T>((resolve, reject) => {
      cancel()
      const call = { resolve, reject }
      calls.push(call)
      current = call as Call<never>
    })
  const searches: (Call<SolvedBuild[]> & {
    args: Parameters<BuildSolver['findBuilds']>[0]
    report: (progress: Progress) => void
  })[] = []
  const checks: Call<LimitCheck[] | undefined>[] = []
  const solver: BuildSolver = {
    cancel: vi.fn(cancel),
    stop: vi.fn(),
    findBuilds(args, report) {
      const calls: Call<SolvedBuild[]>[] = []
      const result = begin(calls)
      searches.push({ ...calls[0], args, report })
      return result
    },
    checkLimits: () => begin(checks),
  }
  return { solver, searches, checks }
}

const progress = (computed: number, skipped = 0): Progress => ({
  computed,
  skipped,
  failed: 0,
  remaining: 30 - computed - skipped,
  total: 30,
})

function setup(filters: Partial<OptConfig> = {}) {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.chars.getOrCreate(agent)
  const optConfigId = database.optConfigs.new({
    optWengine: true,
    wEngineTypes: ['stun'],
    ...filters,
  })
  const addDisc = (slotKey: (typeof allDiscSlotKeys)[number], level = 15) =>
    database.discs.new({
      slotKey,
      setKey: 'AstralVoice',
      rarity: 'S',
      level,
      mainStatKey: discSlotToMainStatKeys[slotKey][0],
      substats: [{ key: 'crit_', upgrades: 2 }],
      location: '',
      lock: false,
      trash: false,
    })
  const discIds = objKeyMap(allDiscSlotKeys, (slot) => addDisc(slot))
  const wengineId = database.wengines.new(initialWengine('DemaraBatteryMarkII'))
  // The filters exclude these: one is equipped, the others have a low level.
  const equippedDisc = addDisc('1')
  database.discs.set(equippedDisc, { location: 'Billy' })
  const lowDisc = addDisc('1', 3)
  const lowWengine = database.wengines.new({
    ...initialWengine('DemaraBatteryMarkII'),
    level: 1,
    modification: 0,
  })

  const fake = fakeSolver()
  const search = createSearch({
    database,
    characterKey: agent,
    solver: fake.solver,
  })
  const given: Partial<SearchInputs> = {
    hitMode: 'avg',
    conditionals: [],
    target: [{ tag: { sheet: 'Anby', name: 'hit' }, multiplier: 1 }],
    team: 'team',
    numWorkers: 1,
    calc: {} as Calculator,
    hits: [{ ref: hit, count: 1 }],
    targetLabel: () => 'Hit',
  }
  /** Reads the inputs again, like a render of the panel. */
  function render(change: Partial<SearchInputs> = {}) {
    Object.assign(given, change)
    const filters = database.optConfigs.get(
      change.optConfigId ?? given.optConfigId ?? optConfigId
    )!
    const protectedAgents = database.chars.keys.filter(
      (key) => database.charMeta.get(key).keepGear
    )
    search.setInputs({
      optConfigId,
      filters,
      ...getEligibleEquipment(
        agent,
        [agent],
        protectedAgents,
        filters,
        database.discs.values,
        database.wengines.values
      ),
      protectedAgents,
      ...given,
    } as SearchInputs)
  }
  /** Starts, and gets past the pause that lets the page paint. */
  async function start() {
    search.start()
    await afterPaint()
  }
  const build: SolvedBuild = { wengineId, discIds, value: 42 }
  async function finish(builds = [build]) {
    fake.searches.at(-1)!.resolve(builds)
    await settle()
  }
  return {
    ...fake,
    database,
    optConfigId,
    discIds,
    wengineId,
    equippedDisc,
    lowDisc,
    lowWengine,
    search,
    render,
    start,
    build,
    finish,
    setFilters: (filters: Partial<OptConfig>) =>
      database.optConfigs.set(optConfigId, filters),
    saved: () => database.generatedBuildList.values,
  }
}
type Setup = ReturnType<typeof setup>

const settle = () => vi.advanceTimersByTimeAsync(0)
const afterPaint = () => vi.advanceTimersByTimeAsync(32)

it('is finished once its builds are saved, and saving them keeps them current', async () => {
  const test = setup()
  const { search, searches, render, start } = test
  expect(search.get()).toMatchObject({ status: 'idle', current: false })
  expect(search.get().ready).toBeUndefined()
  render()
  expect(search.get().ready).toBe(true)
  const seen: string[] = []
  search.subscribe(() => {
    const { status } = search.get()
    seen.push(status)
    if (status === 'finished') expect(test.saved()).toHaveLength(1)
  })
  await start()
  expect(search.get().status).toBe('running')
  searches[0].report(progress(20, 5))
  expect(search.get().progress).toEqual(progress(20, 5))
  await test.finish()
  expect(seen.at(-1)).toBe('finished')
  render()
  expect(search.get()).toMatchObject({
    status: 'finished',
    results: { count: 1, computed: 20, skipped: 5 },
    current: true,
  })
  expect(search.get().progress).toBeUndefined()
  expect(test.saved()).toMatchObject([{ builds: [test.build] }])
})

const counted: [string, StopReason, (test: Setup) => void][] = [
  ['hit mode', 'hitMode', ({ render }) => render({ hitMode: 'crit' })],
  [
    'target',
    'target',
    ({ render }) =>
      render({ hits: [{ ref: { ...hit, dim: 'dazeBuildup' }, count: 1 }] }),
  ],
  ['target taken away', 'target', ({ render }) => render({ hits: [] })],
  [
    // Their hit mode and squad come along, but the player chose the target.
    'Agent whose target it is',
    'targetAgent',
    ({ render }) =>
      render({ targetAgent: 'Billy', hitMode: 'crit', team: "Billy's team" }),
  ],
  [
    // Its settings choose one, but only a search for a teammate's target has it.
    'second stat',
    'secondStat',
    ({ render }) => render({ secondStat: { q: 'anomProf', qt: 'final' } }),
  ],
  ['team', 'setup', ({ render }) => render({ team: 'other team' })],
  [
    'config',
    'setup',
    ({ database, optConfigId, render }) =>
      render({
        optConfigId: database.optConfigs.new(
          database.optConfigs.get(optConfigId)
        ),
      }),
  ],
  [
    'active stat limit',
    'statLimits',
    ({ setFilters }) =>
      setFilters({ statFilters: [limit({ value: 1 }), limit()] }),
  ],
  [
    'stat limit switched off',
    'statLimits',
    ({ setFilters }) =>
      setFilters({ statFilters: [limit({ disabled: true })] }),
  ],
  [
    'level of a disc in use',
    'inventory',
    ({ database, discIds }) => database.discs.set(discIds[1], { level: 12 }),
  ],
  [
    'substat of a disc in use',
    'inventory',
    ({ database, discIds }) =>
      database.discs.set(discIds[1], {
        substats: [{ key: 'crit_', upgrades: 3 }],
      }),
  ],
  [
    'phase of a W-Engine in use',
    'inventory',
    ({ database, wengineId }) => database.wengines.set(wengineId, { phase: 5 }),
  ],
  [
    'disc in use going to another Agent',
    'inventory',
    ({ database, discIds }) =>
      database.discs.set(discIds[1], { location: 'Billy' }),
  ],
  [
    'disc that becomes available',
    'inventory',
    ({ database, equippedDisc }) =>
      database.discs.set(equippedDisc, { location: '' }),
  ],
  [
    'order of the W-Engines',
    'inventory',
    ({ database, wengineId, render }) => {
      const [first, ...rest] = [
        database.wengines.get(wengineId)!,
        { ...database.wengines.get(wengineId)!, id: 'copy' },
      ]
      render({ wengines: [...rest, first] })
    },
  ],
]

const ignored: [string, (test: Setup) => void][] = [
  [
    'second stat that an own target has no use for',
    ({ setFilters }) =>
      setFilters({ secondStat: { q: 'anomProf', qt: 'final' } }),
  ],
  [
    'disc lock',
    ({ database, discIds }) => database.discs.set(discIds[1], { lock: true }),
  ],
  [
    'trash mark',
    ({ database, discIds }) => database.discs.set(discIds[1], { trash: true }),
  ],
  [
    'W-Engine lock',
    ({ database, wengineId }) =>
      database.wengines.set(wengineId, {
        lock: !database.wengines.get(wengineId)!.lock,
      }),
  ],
  [
    'levels of excluded pieces',
    ({ database, equippedDisc, lowDisc, lowWengine }) => {
      database.discs.set(lowDisc, { level: 9 })
      database.discs.set(equippedDisc, { level: 9 })
      database.wengines.set(lowWengine, { phase: 5 })
    },
  ],
  [
    'excluded pieces that come and go',
    ({ database, lowDisc, lowWengine }) => {
      database.discs.new({ ...database.discs.getStorage(lowDisc), level: 0 })
      database.discs.remove(lowDisc)
      database.wengines.remove(lowWengine)
    },
  ],
  [
    'stat limits that are switched off',
    ({ setFilters }) =>
      setFilters({
        statFilters: [
          limit({ value: 5, disabled: true }),
          limit(),
          limit({ tag: { q: 'atk', qt: 'final' }, disabled: true }),
        ],
      }),
  ],
  [
    "Agent's own gear",
    ({ database, discIds, wengineId, render }) => {
      for (const id of Object.values(discIds))
        database.discs.set(id, { location: agent })
      database.wengines.set(wengineId, { location: agent })
      render()
      database.discs.set(discIds[1], { location: '' })
      // The equipped calculator and its target tag are built again.
      render({
        calc: {} as Calculator,
        hits: [{ ref: { ...hit }, count: 1 }],
        target: [{ tag: { sheet: 'Anby', name: 'hit' }, multiplier: 1 }],
      })
    },
  ],
  [
    'W-Engine that dealt the target hit',
    ({ render }) => render({ calc: {} as Calculator, target: undefined }),
  ],
  [
    // One hit is searched and shown without its count.
    'count of a single hit',
    ({ render }) => render({ hits: [{ ref: hit, count: 12 }] }),
  ],
]

/** What an edit of several hits does. Only a change of their total matters. */
const listEdits: [string, boolean, SearchInputs['hits']][] = [
  ['count', true, [several[0], { ref: other, count: 2 }]],
  ['hit', true, [several[0], { ref: { ...other, dim: 'x' }, count: 1.5 }]],
  ['added hit', true, [...several, { ref: hit, count: 1 }]],
  ['removed hit', true, [several[0]]],
  ['order', false, [several[1], several[0]]],
]

const withLimit = { statFilters: [limit()] }

it.each(counted)(
  'stops, and outdates its results, for a changed %s',
  async (_, reason, edit) => {
    const running = setup(withLimit)
    running.render()
    await running.start()
    edit(running)
    running.render()
    expect(running.search.get()).toMatchObject({
      status: 'stopped',
      stopped: reason,
    })
    await running.finish()
    expect(running.search.get().status).toBe('stopped')
    expect(running.saved()).toEqual([])

    const finished = setup(withLimit)
    finished.render()
    await finished.start()
    await finished.finish()
    expect(finished.search.get().current).toBe(true)
    edit(finished)
    finished.render()
    expect(finished.search.get()).toMatchObject({
      status: 'finished',
      current: false,
    })
    expect(finished.search.get().stopped).toBeUndefined()
  }
)

it.each(ignored)('carries on through a changed %s', async (_, edit) => {
  const test = setup(withLimit)
  test.render()
  await test.start()
  edit(test)
  test.render()
  expect(test.search.get().status).toBe('running')
  await test.finish()
  expect(test.search.get()).toMatchObject({ status: 'finished', current: true })

  const finished = setup(withLimit)
  finished.render()
  await finished.start()
  await finished.finish()
  edit(finished)
  finished.render()
  expect(finished.search.get().current).toBe(true)
})

// None of these change which pieces are available.
const filterEdits: Record<
  FilterField,
  [reason: StopReason, edit: Partial<OptConfig>]
> = {
  statFilters: ['statLimits', { statFilters: [limit()] }],
  maxBuildsToShow: ['buildLimit', { maxBuildsToShow: 3 }],
  levelLow: ['discFilters', { levelLow: 14 }],
  levelHigh: ['discFilters', { levelHigh: 14 }],
  slot4: ['discFilters', { slot4: discSlotToMainStatKeys[4].slice(0, 1) }],
  slot5: ['discFilters', { slot5: discSlotToMainStatKeys[5].slice(0, 1) }],
  slot6: ['discFilters', { slot6: discSlotToMainStatKeys[6].slice(0, 1) }],
  setFilter2: ['discFilters', { setFilter2: ['SwingJazz'] }],
  setFilter4: ['discFilters', { setFilter4: ['AstralVoice'] }],
  allowRainbow: ['discFilters', { allowRainbow: true }],
  useEquipped: ['discFilters', { useEquipped: true }],
  optWengine: ['wengineFilters', { optWengine: false }],
  wlevelLow: ['wengineFilters', { wlevelLow: 59 }],
  wlevelHigh: ['wengineFilters', { wlevelHigh: 59 }],
  wEngineTypes: ['wengineFilters', { wEngineTypes: ['stun', 'attack'] }],
  useEquippedWengine: ['wengineFilters', { useEquippedWengine: true }],
}

it.each(Object.entries(filterEdits))(
  'counts an edit of the %s filter, whatever it allows',
  async (_, [reason, filters]) => {
    const { render, start, setFilters, search } = setup()
    render()
    await start()
    setFilters(filters)
    render()
    expect(search.get().stopped).toBe(reason)
  }
)

it('keeps the best builds of a search that the player stops early', async () => {
  const test = setup()
  const { search, searches, solver } = test
  const conditionals = [
    {
      sheet: 'AstralVoice',
      condKey: 'astral',
      src: agent,
      dst: null,
      condValue: 1,
    },
  ] satisfies SearchInputs['conditionals']
  test.render({ hitMode: 'crit', conditionals })
  await test.start()
  search.stop()
  expect(solver.stop).not.toHaveBeenCalled() // nothing to keep yet
  searches[0].report({ ...progress(10), best: 42 })
  search.stop()
  expect(solver.stop).toHaveBeenCalledOnce()
  await test.finish()
  expect(search.get()).toMatchObject({
    status: 'finished',
    current: true,
    results: { count: 1, partial: true },
  })
  expect(test.saved()).toMatchObject([
    { critMode: 'crit', conditionals, partial: true },
  ])
  // It can end by itself before it hears about the stop.
  await test.start()
  searches[1].report({ ...progress(30), best: 42 })
  search.stop()
  await test.finish()
  expect(search.get().results?.partial).toBeUndefined()
  expect(test.saved()[0].partial).toBeUndefined()
})

it('names one reason when several inputs change at once', async () => {
  const test = setup()
  test.render()
  await test.start()
  test.setFilters({ levelLow: 0, statFilters: [limit()] })
  test.render({ team: 'other team', numWorkers: 2 })
  expect(test.search.get().stopped).toBe('statLimits')
  await test.start()
  test.render({ team: 'team', numWorkers: 1 })
  expect(test.search.get().stopped).toBe('setup')
})

/** A search that may use the disc that Billy wears. */
function setupWithBillysGear() {
  const test = setup({ useEquipped: true })
  const protect = (key: CharacterKey, keepGear: boolean) => {
    test.database.chars.getOrCreate(key)
    test.database.charMeta.set(key, { keepGear })
    test.render()
  }
  return { ...test, protect }
}

it('names the protection when it changes the gear that a search may use', async () => {
  const { search, start, finish, protect } = setupWithBillysGear()
  protect('Billy', false)
  await start()
  protect('Billy', true)
  expect(search.get()).toMatchObject({
    status: 'stopped',
    stopped: 'protectedAgents',
  })
  await start()
  protect('Billy', false)
  expect(search.get().stopped).toBe('protectedAgents')
  await start()
  await finish()
  protect('Billy', true)
  expect(search.get()).toMatchObject({ status: 'finished', current: false })
})

it('carries on when Agents without eligible gear get or lose protection', async () => {
  const { search, start, finish, protect } = setupWithBillysGear()
  protect('Nicole', false)
  await start()
  protect('Nicole', true)
  protect(agent, true)
  protect('Nicole', false)
  expect(search.get().status).toBe('running')
  await finish()
  protect('Nicole', true)
  expect(search.get()).toMatchObject({ status: 'finished', current: true })
})

it('names the inventory when a protected Agent leaves the roster and frees their gear', async () => {
  const { database, search, start, render, protect } = setupWithBillysGear()
  protect('Billy', true)
  await start()
  database.chars.remove('Billy')
  render()
  expect(search.get().stopped).toBe('inventory')
})

it('stops for another number of workers, but keeps finished results current', async () => {
  const { render, start, finish, search, searches } = setup()
  render()
  await start()
  render({ numWorkers: 2 })
  expect(search.get()).toMatchObject({ status: 'stopped', stopped: 'workers' })
  await start()
  expect(searches[1].args.numWorkers).toBe(2)
  await finish()
  render({ numWorkers: 3 })
  expect(search.get()).toMatchObject({ status: 'finished', current: true })
})

it('keeps results outdated when an edit is taken back', async () => {
  const { render, start, finish, setFilters, search } = setup()
  render()
  await start()
  await finish()
  setFilters({ setFilter4: ['AstralVoice'] })
  render()
  setFilters({ setFilter4: [] })
  render()
  expect(search.get().current).toBe(false)
})

it('outdates results when an import replaces the search results', async () => {
  const { render, start, finish, database, build, saved, search } = setup()
  render()
  await start()
  await finish()
  const [id] = database.generatedBuildList.keys
  database.generatedBuildList.set(id, { builds: [{ ...build, value: 1 }] })
  expect(saved()).toHaveLength(1)
  render()
  expect(search.get().current).toBe(false)
})

it('keeps results current when a backup dates the discs in use', async () => {
  const { render, start, finish, database, discIds, search } = setup()
  // As stored before discs had a date
  const { discs } = database
  const undated = discs.values.map((disc) => ({
    ...disc,
    addedDate: undefined,
  }))
  discs.clear()
  for (const disc of undated) discs.set(disc.id, disc)
  render()
  await start()
  await finish()

  const backup = database.exportZOOD()
  const dated = backup.discs!.map((disc) => ({ ...disc, addedDate: 5 }))
  importZOOD(database, { ...backup, discs: dated }, false, false)
  expect(discs.get(discIds[1])?.addedDate).toBe(5)
  render()
  expect(search.get().current).toBe(true)
})

it('remembers a start until the inputs arrive', async () => {
  const { render, start, search, searches } = setup()
  await start()
  expect(searches).toEqual([])
  render()
  await afterPaint()
  expect(search.get().status).toBe('running')
  expect(searches).toHaveLength(1)
  search.cancel()

  search.setInputs(undefined)
  await start()
  search.cancel()
  render()
  await afterPaint()
  expect(search.get().status).toBe('idle')
  expect(searches).toHaveLength(1)
})

it('starts with the edits made while the inputs were not followed', async () => {
  const { render, start, finish, setFilters, search, searches } = setup()
  render()
  await start()
  await finish()
  search.setInputs(undefined)
  expect(search.get()).toMatchObject({ status: 'finished', current: true })
  expect(search.get().ready).toBeUndefined()
  setFilters({ maxBuildsToShow: 2 })
  await start()
  expect(searches).toHaveLength(1)
  render()
  await afterPaint()
  expect(search.get().status).toBe('running')
  expect(searches[1].args.numOfBuilds).toBe(2)
})

it('notices what changed while the inputs were not followed', async () => {
  const { render, start, finish, setFilters, search } = setup()
  render()
  await start()
  await finish()
  search.setInputs(undefined)
  setFilters({ maxBuildsToShow: 2 })
  render()
  expect(search.get().current).toBe(false)
})

it.each([
  ['a target', { target: undefined }],
  ['a W-Engine', { wengines: [] }],
  ['a disc', { discsBySlot: objKeyMap(allDiscSlotKeys, () => []) }],
])('does not start without %s', async (_, missing) => {
  const { render, start, search, searches } = setup()
  render(missing)
  expect(search.get().ready).toBe(false)
  await start()
  expect(search.get().status).toBe('idle')
  expect(searches).toEqual([])
})

it.each(listEdits)(
  'with several hits, a changed %s counts: %s',
  async (_, counts, hits) => {
    const running = setup()
    running.render({ hits: several })
    await running.start()
    running.render({ hits })
    expect(running.search.get()).toMatchObject(
      counts ? { status: 'stopped', stopped: 'target' } : { status: 'running' }
    )

    const finished = setup()
    finished.render({ hits: several })
    await finished.start()
    await finished.finish()
    finished.render({ hits })
    expect(finished.search.get().current).toBe(!counts)
  }
)

it.each<[string, boolean, TargetHit[]]>([
  [
    'another hit with the same state first',
    false,
    [mixed[2], mixed[1], mixed[0]],
  ],
  // Stat limits then use the other state.
  ['a hit with the other state first', true, [mixed[1], mixed[0], mixed[2]]],
  [
    'another state for one hit',
    true,
    [mixed[0], mixed[1], { ...mixed[2], stunned: false }],
  ],
  [
    'the states of two hits swapped',
    true,
    mixed.map((hit) => ({ ...hit, stunned: !hit.stunned })),
  ],
])(
  'follows %s of hits with a Stunned enemy and without (outdated: %s)',
  async (_, outdated, hits) => {
    const running = setup()
    running.render({ hits: mixed })
    await running.start()
    running.render({ hits })
    expect(running.search.get()).toMatchObject(
      outdated
        ? { status: 'stopped', stopped: 'target' }
        : { status: 'running' }
    )
    const finished = setup()
    finished.render({ hits: mixed })
    await finished.start()
    await finished.finish()
    expect(finished.saved()).toMatchObject([{ hits: mixed }])
    finished.render({ hits })
    expect(finished.search.get().current).toBe(!outdated)
  }
)

it('saves every hit of a search for several, and only then', async () => {
  const { render, start, finish, saved } = setup()
  render({ hits: [{ ref: hit, count: 12 }] })
  await start()
  await finish()
  expect(saved()).toMatchObject([{ target: hit, targetLabel: 'Hit' }])
  expect(saved()[0]).not.toHaveProperty('hits')
  render({ hits: several, targetLabel: () => 'Two hits' })
  await start()
  await finish()
  expect(saved()).toMatchObject([
    { target: hit, targetLabel: 'Two hits', hits: several },
  ])
})

it('saves what each of several hits adds, under the latest name of the target', async () => {
  const { search, searches, start, render, build, finish, saved } = setup()
  const tag = { sheet: 'Anby', name: 'hit' } as const
  const hitFrames = [{ tag, multiplier: 12 }, undefined]
  render({ hits: several, hitFrames, targetName: 'Burst' })
  await start()
  expect(searches[0].args.hitFrames).toEqual(hitFrames)
  render({ targetName: 'Stun window' })
  expect(search.get().status).toBe('running')
  await finish([{ ...build, hitValues: [42, 0] }])
  expect(saved()).toMatchObject([
    { targetName: 'Stun window', builds: [{ value: 42, hitValues: [42, 0] }] },
  ])

  // Only the results still have the old name.
  render({ targetName: 'Opener' })
  expect(search.get()).toMatchObject({ status: 'finished', current: true })
  expect(saved()).toMatchObject([{ targetName: 'Stun window' }])
})

it('saves whose target a search was for, unless it is the own target', async () => {
  const { search, render, start, finish, saved } = setup()
  render({ targetAgent: 'Billy' })
  await start()
  await finish()
  expect(saved()).toMatchObject([{ targetAgent: 'Billy' }])
  // Back to the own target, which has the same hit here.
  render({ targetAgent: undefined })
  expect(search.get().current).toBe(false)
  await start()
  await finish()
  expect(saved()).toHaveLength(1)
  expect(saved()[0]).not.toHaveProperty('targetAgent')
})

it('searches with the second stat, and saves it with what each build has of it', async () => {
  const { search, searches, start, render, build, finish, saved } = setup()
  const secondStat = { q: 'enerRegen', qt: 'final' } as const
  render({ targetAgent: 'Billy', secondStat })
  await start()
  expect(searches[0].args.secondStat).toEqual(secondStat)
  await finish([{ ...build, secondValue: 2.8 }])
  expect(saved()).toMatchObject([
    { secondStat, builds: [{ value: 42, secondValue: 2.8 }] },
  ])
  // Equal, although it is another object
  render({ secondStat: { ...secondStat } })
  expect(search.get().current).toBe(true)
  // Taken away, it outdates the results, which still say what it was.
  render({ secondStat: undefined })
  expect(search.get().current).toBe(false)
  expect(saved()).toMatchObject([{ secondStat }])
  await start()
  expect(searches[1].args.secondStat).toBeUndefined()
  search.cancel()
  expect(saved()).toMatchObject([{ builds: [{ secondValue: 2.8 }] }])
  await start()
  await finish()
  expect(saved()[0].secondStat).toBeUndefined()
  expect(saved()[0].builds[0]).not.toHaveProperty('secondValue')
})

it("names the target when an own one, which has no second stat, takes a teammate's place", async () => {
  const { search, start, render } = setup()
  render({
    targetAgent: 'Billy',
    secondStat: { q: 'enerRegen', qt: 'final' },
  })
  await start()
  render({ targetAgent: undefined, secondStat: undefined })
  expect(search.get().stopped).toBe('targetAgent')
})

it("says whose setup changed when it isn't the own one", async () => {
  const { search, render, start } = setup()
  render({ targetAgent: 'Billy' })
  await start()
  render({ team: 'other team' })
  expect(search.get()).toMatchObject({
    status: 'stopped',
    stopped: 'setup',
    stoppedFor: 'Billy',
  })
  await start()
  expect(search.get().stoppedFor).toBeUndefined()
  // Another target concerns no setup.
  render({ targetAgent: undefined })
  expect(search.get()).toMatchObject({ stopped: 'targetAgent' })
  expect(search.get().stoppedFor).toBeUndefined()
})

it("ends a search, and starts none, while the chosen Agent's target can't be used", async () => {
  const { search, searches, render, start, finish, saved } = setup()
  render({ targetAgent: 'Billy' })
  await start()
  await finish()
  await start()
  search.setInputs(undefined)
  search.setBlocked(true)
  expect(search.get()).toMatchObject({
    status: 'stopped',
    stopped: 'targetLost',
    stoppedFor: 'Billy',
    current: false,
    ready: false,
  })
  // Neither now nor once it can be used again.
  await start()
  search.setBlocked(false)
  expect(search.get()).toMatchObject({ status: 'idle', ready: undefined })
  render()
  await afterPaint()
  expect(search.get()).toMatchObject({ status: 'idle', ready: true })
  expect(searches).toHaveLength(2)
  expect(saved()).toHaveLength(1)
})

it('forgets a start that waits when the target turns out to be unusable', async () => {
  const { search, searches, render, start } = setup()
  await start()
  search.setBlocked(true)
  search.setBlocked(false)
  render()
  await afterPaint()
  expect(search.get().status).toBe('idle')
  expect(searches).toEqual([])
})

it("outdates finished results while the chosen Agent's target can't be used", async () => {
  const { search, render, start, finish } = setup()
  render({ targetAgent: 'Billy' })
  await start()
  await finish()
  search.setBlocked(true)
  expect(search.get()).toMatchObject({ status: 'finished', current: false })
})

it('does not reach the solver when cancelled before the page paints', async () => {
  const { render, start, search, searches } = setup()
  render()
  search.start()
  expect(search.get().status).toBe('running')
  search.cancel()
  expect(search.get().status).toBe('idle')
  await afterPaint()
  expect(searches).toEqual([])
  search.start()
  search.cancel()
  await start()
  expect(searches).toHaveLength(1)
})

it.each(['error', 'result'])(
  'ignores a late %s of a cancelled search',
  async (response) => {
    const { render, start, build, search, searches, saved } = setup()
    render()
    await start()
    // It has settled, but the search hasn't had its turn to handle that.
    if (response === 'error') searches[0].reject('worker error')
    else searches[0].resolve([build])
    search.cancel()
    await start()
    searches[0].report(progress(30))
    expect(search.get()).toMatchObject({ status: 'running' })
    expect(search.get().progress).toBeUndefined()
    expect(saved()).toEqual([])
  }
)

it('tells a search that never started from one that broke off, and can retry', async () => {
  const { render, start, finish, search, searches } = setup()
  render()
  await start()
  searches[0].reject('no worker')
  await settle()
  expect(search.get()).toMatchObject({
    status: 'failed',
    failure: 'searchStartFailed',
  })
  await start()
  expect(search.get().failure).toBeUndefined()
  searches[1].report(progress(1))
  searches[1].reject('worker error')
  await settle()
  expect(search.get()).toMatchObject({
    status: 'failed',
    failure: 'searchFailed',
  })
  await start()
  await finish()
  expect(search.get()).toMatchObject({ status: 'finished', current: true })
})

it('reloads once and reports searchLoadFailed for missing worker or dynamic sheet chunks even after progress', async () => {
  const reload = vi.fn()
  const address = location
  vi.stubGlobal(
    'location',
    new Proxy({} as Location, {
      get: (_, key) => {
        if (key === 'reload') return reload
        const value = Reflect.get(address, key, address)
        return typeof value === 'function' ? value.bind(address) : value
      },
      set: (_, key, value) => Reflect.set(address, key, value, address),
    })
  )
  const { render, start, search, searches } = setup()
  render()
  await start()
  searches[0].report(progress(1))
  searches[0].reject(new WorkerLoadError('Worker failed to load'))
  await settle()
  expect(reload).toHaveBeenCalledOnce()
  expect(search.get().status).toBe('running')
  await vi.advanceTimersByTimeAsync(10_000)
  expect(search.get()).toMatchObject({
    status: 'failed',
    failure: 'searchLoadFailed',
  })

  await start()
  searches[1].reject(
    new TypeError('Failed to fetch dynamically imported module: /wengine.js')
  )
  await settle()
  expect(reload).toHaveBeenCalledOnce()
  expect(search.get()).toMatchObject({
    status: 'failed',
    failure: 'searchLoadFailed',
  })
})

it.each(['first list', 'first config link', 'existing list'])(
  'fails when it cannot save the %s, and keeps the last builds',
  async (step) => {
    const test = setup()
    const { database, optConfigId, render, start, finish, build, search } = test
    render()
    if (step === 'existing list') {
      await start()
      await finish()
    }
    const before = database.exportZOOD()
    const stored = database.storage.entries
    const rejected =
      step === 'first config link'
        ? optConfigId
        : (database.optConfigs.get(optConfigId)?.generatedBuildListId ??
          database.generatedBuildList.generateKey())
    const reject = rejectStorageWrite(database, rejected)
    await start()
    await finish([{ ...build, value: 99 }])
    expect(search.get()).toMatchObject({
      status: 'failed',
      failure: 'searchSaveFailed',
      current: false,
    })
    expect(search.get().results).toBeUndefined()
    expect(database.exportZOOD()).toEqual(before)
    expect(database.storage.entries).toEqual(stored)
    reject.mockRestore()
    await start()
    await finish([{ ...build, value: 56 }])
    expect(search.get()).toMatchObject({ status: 'finished', current: true })
    expect(test.saved()).toMatchObject([{ builds: [{ value: 56 }] }])
    expect(
      database.optConfigs.getStorage(optConfigId).generatedBuildListId
    ).toBe(database.generatedBuildList.keys[0])
  }
)

/** Finds no builds, so that the check for blocking limits follows. */
async function checking() {
  const test = setup(withLimit)
  test.render()
  await test.start()
  await test.finish([])
  expect(test.search.get()).toMatchObject({
    status: 'finished',
    results: { count: 0 },
    current: true,
    limits: 'checking',
  })
  return test
}

it('is finished without builds, then finds out which limits block', async () => {
  const { search, checks, render, setFilters } = await checking()
  const blocking = [{ index: 0, filter: limit(), reachable: 9, blocks: true }]
  render()
  checks[0].resolve(blocking)
  await settle()
  expect(search.get().limits).toBe(blocking)
  setFilters({ statFilters: [] })
  render()
  expect(search.get().current).toBe(false)
})

it('stays finished when the check for blocking limits fails', async () => {
  const { search, checks } = await checking()
  checks[0].reject('worker error')
  await settle()
  expect(search.get()).toMatchObject({ status: 'finished', current: true })
  expect(search.get().limits).toBeUndefined()
})

it.each([
  ['an edit', ({ render }: Setup) => render({ team: 'other team' })],
  ['a new search', ({ search }: Setup) => search.start()],
  ['leaving', ({ search }: Setup) => search.cancel()],
])('ends the check for blocking limits on %s', async (_, end) => {
  const test = await checking()
  end(test)
  expect(test.solver.cancel).toHaveBeenCalled()
  expect(test.search.get().limits).toBeUndefined()
  test.checks[0].resolve([])
  await settle()
  expect(test.search.get().limits).toBeUndefined()
})

it('has no limits to check when all are switched off', async () => {
  const test = setup({ statFilters: [limit({ disabled: true })] })
  test.render()
  await test.start()
  await test.finish([])
  expect(test.search.get()).toMatchObject({ status: 'finished' })
  expect(test.search.get().limits).toBeUndefined()
  expect(test.checks).toEqual([])
})
