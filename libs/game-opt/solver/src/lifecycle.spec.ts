import { read } from '@genshin-optimizer/pando/engine'
import { Solver, type SolverConfig } from './index.js'

function config(): SolverConfig<number> {
  return {
    nodes: [read({ q: 'score' }, 'sum')],
    minimum: [Number.NEGATIVE_INFINITY],
    candidates: [[{ id: 1, score: 10 }], [{ id: 2, score: 3 }]],
    topN: 5,
    numWorkers: 8,
    setProgress: vi.fn(),
  }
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

afterEach(() => {
  vi.unstubAllGlobals()
})

class BrowserWorker {
  terminate = vi.fn()
  postMessage() {}
  onmessage?: (event: MessageEvent) => void
  onerror?: (event: ErrorEvent) => void
  onmessageerror?: (event: MessageEvent) => void

  complete() {
    this.onmessage?.(
      new MessageEvent('message', {
        data: {
          ty: 'progress',
          computed: 1,
          failed: 0,
          skipped: 0,
          remaining: 0,
          total: 1,
          idle: false,
          builds: [{ ids: [1, 2], value: 13 }],
        },
      })
    )
  }
}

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

test('cancellation releases the selected pool immediately and only the restart can report results', async () => {
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  const cfg = largeSearch()
  const cancelled = new Solver(cfg)
  cancelled.terminate('cancel')
  expect(Worker.mock.instances).toHaveLength(3)
  for (const worker of Worker.mock.instances) {
    expect(worker.terminate).toHaveBeenCalledOnce()
    worker.complete()
  }
  await expect(cancelled.results).rejects.toBe('cancel')
  expect(cfg.setProgress).not.toHaveBeenCalled()

  const next = config()
  const restarted = new Solver(next)
  const worker = Worker.mock.instances.at(-1)!
  worker.complete()
  await expect(restarted.results).resolves.toEqual([{ ids: [1, 2], value: 13 }])
  expect(worker.terminate).toHaveBeenCalledOnce()
  expect(next.setProgress).toHaveBeenCalledTimes(1)
  worker.complete()
  expect(next.setProgress).toHaveBeenCalledTimes(1)
})
