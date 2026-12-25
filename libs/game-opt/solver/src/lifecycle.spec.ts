import { read } from '@genshin-optimizer/pando/engine'
import { Solver, type SolverConfig } from './index.js'
import type { Command, ProgressMsg } from './workerHandle.js'

function config() {
  return {
    nodes: [read({ q: 'score' }, 'sum')],
    minimum: [Number.NEGATIVE_INFINITY],
    candidates: [[{ id: 1, score: 10 }], [{ id: 2, score: 3 }]],
    topN: 5,
    numWorkers: 8,
    setProgress: vi.fn(),
  } satisfies SolverConfig<number>
}

function largeSearch(): SolverConfig<number> {
  return {
    ...config(),
    candidates: Array.from({ length: 7 }, (_, slot) =>
      Array.from({ length: 10 }, (_, i) => ({ id: slot * 10 + i, score: i }))
    ),
    topN: 10,
    numWorkers: 3,
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.runOnlyPendingTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

class BrowserWorker {
  terminate = vi.fn()
  commands: Command[] = []
  postMessage(command: Command) {
    this.commands.push(command)
  }
  onmessage?: (event: MessageEvent) => void
  onerror?: (event: ErrorEvent) => void
  onmessageerror?: (event: MessageEvent) => void

  report(update: Partial<ProgressMsg> = {}) {
    const data: ProgressMsg = {
      ty: 'progress',
      computed: 0,
      failed: 0,
      skipped: 0,
      remaining: 0,
      total: 0,
      idle: true,
      ...update,
    }
    this.onmessage?.(new MessageEvent('message', { data }))
  }

  complete() {
    this.report({
      computed: 1,
      total: 1,
      builds: [{ ids: [0, 0], value: 13 }],
    })
  }
}

test('only dense slot indices cross the worker boundary and original IDs break ties in input order', async () => {
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  const solver = new Solver({
    ...config(),
    candidates: [
      [
        { id: 'z', score: 9 },
        { id: 'a', score: 9 },
      ],
      [{ id: 'z', score: 1 }],
    ] as unknown as SolverConfig<string>['candidates'],
    filter: [[['a', 'z'], ['z']]],
    numWorkers: 1,
  })
  const [worker] = Worker.mock.instances
  worker.report()
  expect(worker.commands).toMatchObject([
    {
      ty: 'init',
      candidates: [[{ id: 0 }, { id: 1 }], [{ id: 0 }]],
      slotLists: [[[1, 0]], [[0]]],
    },
    { ty: 'add', works: [{ ids: [0, 0] }] },
  ])
  worker.report({
    computed: 2,
    builds: [
      { ids: [1, 0], value: 10 },
      { ids: [0, 0], value: 10 },
    ],
  })
  await expect(solver.results).resolves.toEqual([
    { ids: ['z', 'z'], value: 10 },
    { ids: ['a', 'z'], value: 10 },
  ])
})

test('stopping early resolves with the best builds so far and frees busy workers', async () => {
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  const setProgress = vi.fn()
  const solver = new Solver({ ...largeSearch(), setProgress })
  const workers = Worker.mock.instances
  for (const worker of workers) worker.report()
  const ids = (id: number) => Array.from({ length: 7 }, () => id)
  workers[0].report({ idle: false, builds: [{ ids: ids(8), value: 56 }] })
  workers[1].report({ idle: false, builds: [{ ids: ids(9), value: 63 }] })
  solver.stop()
  const values = (await solver.results).map(({ value }) => value)
  expect(values).toEqual([63, 56])
  const last = setProgress.mock.lastCall![0]
  expect(last.best).toBe(63)
  expect(last.remaining).toBeGreaterThan(0)
  expect(workers[0].terminate).toHaveBeenCalled()
})

test('unchanged progress leaves ranked scores untouched and avoids redundant cutoffs', async () => {
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  const solver = new Solver({ ...largeSearch(), numWorkers: 1, topN: 10 })
  const [worker] = Worker.mock.instances
  worker.report()
  const score = vi.fn(() => 42)
  const builds = Array.from({ length: 10 }, (_, i) => ({
    ids: [i],
    get value() {
      return score()
    },
  }))
  worker.report({ idle: false, builds, computed: 10, remaining: 100 })
  expect(solver.optThreshold).toBe(42)
  score.mockClear()
  worker.report({ idle: false, computed: 1, remaining: 99 })
  expect(score).not.toHaveBeenCalled()
  expect(worker.commands.filter((c) => c.ty === 'config')).toEqual([])
  solver.terminate('cancel')
  await expect(solver.results).rejects.toBe('cancel')
})

test.each([1, 3])(
  'broadcasts the Nth score only to workers behind it with %i worker(s)',
  async (numWorkers) => {
    const Worker = vi.fn(BrowserWorker)
    vi.stubGlobal('Worker', Worker)
    const cfg = largeSearch()
    const ids = cfg.candidates.map((slot) => slot.map((c) => c.id))
    const filter = ids[0].map((id) => [[id], ...ids.slice(1)])
    const solver = new Solver({ ...cfg, filter, numWorkers })
    const workers = Worker.mock.instances
    for (const worker of workers) worker.report()
    const builds = Array.from({ length: 10 }, (_, i) => ({
      ids: [i],
      value: 40 + i,
    }))
    workers[0].report({
      builds: builds.slice(1),
      computed: 9,
      idle: false,
      remaining: 100,
    })
    expect(solver.optThreshold).toBe(Number.NEGATIVE_INFINITY)
    workers.at(-1)!.report({
      builds: numWorkers === 1 ? builds : builds.slice(0, 1),
      computed: 1,
      idle: false,
      remaining: 99,
    })
    for (const worker of workers)
      expect(worker.commands.filter((c) => c.ty === 'config')).toEqual(
        numWorkers === 1 ? [] : [{ ty: 'config', threshold: 40 }]
      )
    solver.terminate('cancel')
    await expect(solver.results).rejects.toBe('cancel')
  }
)

test('all workers start at the best bounds and a rising cutoff immediately skips only weaker queued work', async () => {
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  const slot = Array.from({ length: 100 }, (_, id) => ({
    id,
    score: Math.min(id, 95),
  }))
  const solver = new Solver({
    ...config(),
    candidates: [slot],
    filter: slot.map(({ id }) => [[id]]),
    numWorkers: 3,
    topN: 1,
  })
  const workers = Worker.mock.instances
  for (const w of workers) w.report()
  for (const w of workers)
    expect(w.commands.at(-1)).toMatchObject({
      ty: 'add',
      works: [{ upperBound: 95 }],
    })
  workers[0].report({ builds: [{ ids: [95], value: 95 }], computed: 1 })
  expect(solver.progress).toMatchObject({
    computed: 1,
    remaining: 4,
    skipped: 95,
  })
  for (const w of workers) w.report({ computed: 1 })
  workers[1].report({ computed: 1 })
  await expect(solver.results).resolves.toEqual([{ ids: [95], value: 95 }])
})

test('a fast worker cannot take a full batch while its peers are still starting', async () => {
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  const slot = Array.from({ length: 100 }, (_, id) => ({ id, score: id }))
  const solver = new Solver({
    ...config(),
    candidates: [slot],
    filter: slot.map(({ id }) => [[id]]),
    numWorkers: 3,
  })
  const [fast, second, third] = Worker.mock.instances
  fast.report()
  fast.report({ computed: 1 })
  second.report()
  third.report()
  expect(third.commands.at(-1)).toMatchObject({ works: [{ upperBound: 96 }] })
  solver.terminate('cancel')
  await expect(solver.results).rejects.toBe('cancel')
})

test('one group below the evaluation split threshold starts on all available workers', async () => {
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  const cfg = largeSearch()
  const candidates = cfg.candidates.slice(0, 6)
  const filter = [candidates.map((slot) => slot.map((c) => c.id))]
  const solver = new Solver({ ...cfg, candidates, filter, numWorkers: 4 })
  expect(Worker.mock.instances).toHaveLength(4)
  for (const w of Worker.mock.instances) {
    w.report()
    expect(w.commands.at(-1)).toMatchObject({
      ty: 'add',
      works: [{ count: 250_000 }],
    })
  }
  for (const w of Worker.mock.instances) w.report({ computed: 250_000 })
  await expect(solver.results).resolves.toEqual([])
})

test('idle workers keep stealing after the central queue drains, with one request per donor in flight', async () => {
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  const cfg = largeSearch()
  const solver = new Solver(cfg)
  const [donor, second, third] = Worker.mock.instances
  const requests = () => donor.commands.filter((c) => c.ty === 'work?')
  donor.report()
  second.report()
  third.report()
  expect(requests()).toHaveLength(0)
  second.report({ computed: 3_500_000 })
  third.report({ computed: 3_500_000 })
  expect(requests()).toHaveLength(1)

  const ids = Array.from({ length: 7 }, () =>
    Array.from({ length: 10 }, (_, id) => id)
  )
  const share = (first: number, second = ids[1]) => ({
    ids: [[first], second, ...ids.slice(2)],
    count: second.length * 100_000,
  })
  const donate = (...works: ReturnType<typeof share>[]) =>
    donor.onmessage?.(
      new MessageEvent('message', { data: { ty: 'add', works } })
    )
  donate(share(0), share(1))
  second.report({ computed: 1_000_000 })
  third.report({ computed: 1_000_000 })
  expect(requests()).toHaveLength(2)
  const a = share(2, [0, 1, 2])
  const b = share(2, [3, 4, 5])
  donate(a, b)
  expect(second.commands.at(-1)).toEqual({ ty: 'add', works: [a] })
  expect(third.commands.at(-1)).toEqual({ ty: 'add', works: [b] })
  donor.report({ computed: 400_000 })
  second.report({ computed: 300_000 })
  third.report({ computed: 300_000 })
  await expect(solver.results).resolves.toEqual([])
  expect(solver.progress).toMatchObject({ remaining: 0, computed: 10_000_000 })
})

test('a search with no eligible builds finishes without starting workers', async () => {
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  const cfg = config()
  cfg.minimum = [20]
  const solver = new Solver(cfg)
  expect(Worker).not.toHaveBeenCalled()
  await expect(solver.results).resolves.toEqual([])
  expect(cfg.setProgress).toHaveBeenLastCalledWith({
    computed: 0,
    failed: 0,
    skipped: 1,
    remaining: 0,
    total: 1,
  })
})

test.each(['error', 'messageerror'] as const)(
  'a worker %s rejects the search and frees the pool',
  async (type) => {
    const Worker = vi.fn(BrowserWorker)
    vi.stubGlobal('Worker', Worker)
    const solver = new Solver(largeSearch())
    const worker = Worker.mock.instances[0]
    if (type === 'error')
      worker.onerror?.(new ErrorEvent(type, { message: 'load failed' }))
    else worker.onmessageerror?.(new MessageEvent(type))
    for (const w of Worker.mock.instances)
      expect(w.terminate).toHaveBeenCalledOnce()
    await expect(solver.results).rejects.toThrow(
      type === 'error' ? 'load failed' : /message/i
    )
  }
)

test('marks a worker error before its first reply as a load failure, but not after it has started', async () => {
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)

  const missing = new Solver(config())
  Worker.mock.instances[0].onerror?.(new ErrorEvent('error'))
  await expect(missing.results).rejects.toMatchObject({
    name: 'WorkerLoadError',
  })
  expect(Worker.mock.instances[0].terminate).toHaveBeenCalledOnce()

  // The next search starts a fresh worker rather than reusing the broken one.
  const started = new Solver(config())
  expect(Worker).toHaveBeenCalledTimes(2)
  const worker = Worker.mock.instances[1]
  worker.report()
  worker.onerror?.(new ErrorEvent('error', { message: 'runtime crash' }))
  const runtimeError = await started.results.catch((error) => error)
  expect(runtimeError).toBeInstanceOf(Error)
  expect((runtimeError as Error).name).not.toBe('WorkerLoadError')
  expect((runtimeError as Error).message).toBe('runtime crash')
})

test('one indivisible search only starts one worker', async () => {
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  const solver = new Solver(config())
  expect(Worker).toHaveBeenCalledTimes(1)
  solver.terminate('cancel')
  await expect(solver.results).rejects.toBe('cancel')
})

test('a zero worker limit cannot leave a search waiting forever', () => {
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  expect(() => new Solver({ ...config(), numWorkers: 0 })).toThrow(/worker/i)
  expect(Worker).not.toHaveBeenCalled()
})

test('a failure creating the second worker releases the first', async () => {
  const workers: BrowserWorker[] = []
  vi.stubGlobal(
    'Worker',
    class extends BrowserWorker {
      constructor() {
        super()
        if (workers.length) throw new Error('worker limit')
        workers.push(this)
      }
    }
  )
  const solver = new Solver(largeSearch())
  await expect(solver.results).rejects.toThrow('worker limit')
  expect(workers[0].terminate).toHaveBeenCalledOnce()
})

test('completed searches reuse idle workers until timeout, clearing the first idle deadline', async () => {
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  const first = new Solver(config())
  const [worker] = Worker.mock.instances
  worker.report()
  worker.complete()
  await expect(first.results).resolves.toEqual([{ ids: [1, 2], value: 13 }])
  const next = new Solver(config())
  expect(Worker).toHaveBeenCalledTimes(1)
  expect(worker.commands.at(-1)?.ty).toBe('init')
  vi.runAllTimers()
  expect(worker.terminate).not.toHaveBeenCalled()
  worker.report()
  worker.complete()
  await expect(next.results).resolves.toEqual([{ ids: [1, 2], value: 13 }])
  vi.runAllTimers()
  expect(worker.terminate).toHaveBeenCalledOnce()
})

test('cancellation releases the selected pool immediately and only the restart can report results', async () => {
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  const cfg = largeSearch()
  const cancelled = new Solver(cfg)
  for (const worker of Worker.mock.instances) worker.report()
  Worker.mock.instances[0].report({ idle: false, computed: 1, remaining: 100 })
  const reported = vi.mocked(cfg.setProgress).mock.calls.length
  cancelled.terminate('cancel')
  expect(Worker.mock.instances).toHaveLength(3)
  for (const worker of Worker.mock.instances) {
    expect(worker.terminate).toHaveBeenCalledOnce()
    worker.complete()
  }
  await expect(cancelled.results).rejects.toBe('cancel')
  expect(cfg.setProgress).toHaveBeenCalledTimes(reported)

  const next = config()
  const restarted = new Solver(next)
  const worker = Worker.mock.instances.at(-1)!
  worker.complete()
  await expect(restarted.results).resolves.toEqual([{ ids: [1, 2], value: 13 }])
  expect(worker.terminate).not.toHaveBeenCalled()
  expect(next.setProgress).toHaveBeenCalledTimes(1)
  worker.complete()
  expect(next.setProgress).toHaveBeenCalledTimes(1)
})
