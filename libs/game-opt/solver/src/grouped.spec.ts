// @vitest-environment node
import {
  cmpGE,
  constant,
  min,
  prod,
  read,
  subscript,
  sum,
  sumfrac,
} from '@genshin-optimizer/pando/engine'
import { Solver } from './index.js'
import { Worker as SolverWorker } from './worker.js'
import type { Command } from './workerHandle.js'

afterEach(() => vi.unstubAllGlobals())

function captureWorkerMessages() {
  const messages: Command[] = []
  vi.stubGlobal(
    'Worker',
    class {
      postMessage(message: Command) {
        messages.push(structuredClone(message))
      }
      terminate() {}
    }
  )
  return messages
}

test('shared buckets shrink before dispatch, without losing a weaker choice required by another group', async () => {
  const messages = captureWorkerMessages()
  const slot = Array.from({ length: 500 }, (_, id) => ({ id, score: id }))
  const shared = slot.map((c) => c.id).reverse()
  const solver = new Solver({
    nodes: [read({ q: 'score' })],
    minimum: [0],
    candidates: [slot, [{ id: 1 }, { id: 2 }, { id: 3, score: 1000 }]],
    filter: [
      [shared, [1]],
      [shared, [2]],
      [[0], [3]],
    ],
    topN: 2,
    numWorkers: 1,
    setProgress: vi.fn(),
  })
  expect(solver.progress).toMatchObject({
    remaining: 5,
    total: 1001,
    skipped: 996,
  })
  const [browser] = solver.info.keys()
  solver.idle(browser)
  const init = messages.find((m) => m.ty === 'init')!
  const batch = messages.find((m) => m.ty === 'add')!
  expect(init.candidates[0].map((c) => c['score'])).toEqual([0, 498, 499])
  const worker = new SolverWorker(init)
  worker.add(batch.works, batch.graphs)
  while (worker.hasWork()) worker.compute()
  expect(worker.builds).toEqual([
    { ids: [0, 2], value: 1000 },
    { ids: [2, 0], value: 499 },
  ])
  solver.terminate('cancel')
  await expect(solver.results).rejects.toBe('cancel')
})

test('set-specific DEF and Anomaly Mastery bonuses only constrain replacements in their own groups', async () => {
  const messages = captureWorkerMessages()
  const shared = [1, 2, 3]
  const solver = new Solver({
    nodes: [
      sum(
        read({ q: 'score' }),
        cmpGE(read({ q: 'a' }), 1, min(5, read({ q: 'def' })), 0),
        cmpGE(read({ q: 'b' }), 1, min(5, read({ q: 'anomMas' })), 0)
      ),
    ],
    minimum: [0],
    candidates: [
      [
        { id: 1, score: 3 },
        { id: 2, score: 1, def: 6 },
        { id: 3, score: 1, anomMas: 6 },
      ],
      [{ id: 4 }, { id: 5, a: 1 }, { id: 6, b: 1 }],
    ],
    filter: [
      [shared, [4]],
      [shared, [5]],
      [shared, [6]],
    ],
    groupReadKeys: ['a', 'b'],
    topN: 1,
    numWorkers: 1,
    setProgress: vi.fn(),
  })
  expect(solver.progress).toMatchObject({ total: 9, remaining: 5, skipped: 4 })
  const [browser] = solver.info.keys()
  solver.idle(browser)
  const batch = messages.find((m) => m.ty === 'add')!
  const worker = new SolverWorker(messages.find((m) => m.ty === 'init')!)
  worker.add(batch.works, batch.graphs)
  while (worker.hasWork()) worker.compute()
  expect(worker.builds).toEqual([{ ids: [1, 1], value: 6 }])
  solver.terminate('cancel')
  await expect(solver.results).rejects.toBe('cancel')
})

test('a stat filter removes infeasible discs before dispatch and preserves the original total', async () => {
  const messages = captureWorkerMessages()
  const solver = new Solver({
    nodes: [read({ q: 'score' }), read({ q: 'stat' })],
    minimum: [0, 5],
    candidates: [
      [
        { id: 1, score: 9 },
        { id: 2, stat: 4, score: 3 },
      ],
      [
        { id: 3, stat: 1 },
        { id: 4, stat: 2 },
      ],
    ],
    filter: [
      [
        [1, 2],
        [3, 4],
      ],
    ],
    topN: 4,
    numWorkers: 1,
    setProgress: vi.fn(),
  })
  expect(solver.progress).toMatchObject({ total: 4, remaining: 2, skipped: 2 })
  expect(messages.find((m) => m.ty === 'init')!.candidates[0]).toEqual([
    { id: 0, stat: 4, score: 3 },
  ])
  solver.terminate('cancel')
  await expect(solver.results).rejects.toBe('cancel')
})

test('equivalent deferred configurations reuse the dispatched graph', async () => {
  const messages = captureWorkerMessages()
  const solver = new Solver({
    nodes: [cmpGE(read({ q: 'flag' }), 1, read({ q: 'score' }), 0)],
    minimum: [0],
    candidates: [
      [{ id: 1, flag: 1 }, { id: 2, flag: 2 }, { id: 3 }],
      [
        { id: 4, score: 1 },
        { id: 5, score: 2 },
      ],
    ],
    firstSlotGroups: [[1], [2], [3]],
    topN: 2,
    numWorkers: 1,
    setProgress: vi.fn(),
  })
  const [browser] = solver.info.keys()
  solver.idle(browser)
  solver.idle(browser)
  const batches = messages.filter((m) => m.ty === 'add')
  expect(batches[1].works[0].graphId).toBe(batches[0].works[0].graphId)
  expect(batches[1].graphs).toBeUndefined()
  solver.terminate('cancel')
  await expect(solver.results).rejects.toBe('cancel')
})

test('a deferred configuration can dispatch a newly pruned disc list after worker startup', async () => {
  const messages = captureWorkerMessages()
  const solver = new Solver({
    nodes: [read({ q: 'score' }), read({ q: 'stat' })],
    minimum: [0, 1],
    candidates: [
      [{ id: 1, stat: 1 }, { id: 2 }],
      [
        { id: 3, score: 1 },
        { id: 4, score: 9 },
      ],
    ],
    firstSlotGroups: [[1, 2]],
    topN: 1,
    numWorkers: 1,
    setProgress: vi.fn(),
  })
  const [browser] = solver.info.keys()
  solver.idle(browser)
  expect(solver.progress).toMatchObject({ total: 4, remaining: 1, skipped: 3 })
  const worker = new SolverWorker(messages.find((m) => m.ty === 'init')!)
  const batch = messages.find((m) => m.ty === 'add')!
  worker.add(batch.works, batch.graphs)
  while (worker.hasWork()) worker.compute()
  expect(worker.builds).toEqual([{ ids: [0, 1], value: 9 }])
  solver.terminate('cancel')
  await expect(solver.results).rejects.toBe('cancel')
})

test('only the strongest first-slot configuration is dispatched before its cutoff rules out the rest', async () => {
  const messages = captureWorkerMessages()
  const level = read({ q: 'level' }, 'sum')
  const solver = new Solver({
    nodes: [
      sum(
        cmpGE(read({ q: 'a' }, 'sum'), 1, subscript(level, [0, 3, 5]), 0),
        cmpGE(read({ q: 'b' }, 'sum'), 1, subscript(level, [0, 6, 9]), 0)
      ),
    ],
    minimum: [0],
    candidates: [
      [
        { id: 8, a: 1, level: 2 },
        { id: 7, b: 1, level: 1 },
        { id: 6, a: 1, level: 1 },
        { id: 5, b: 1, level: 1 },
      ],
      [{ id: 4 }, { id: 3 }],
    ],
    filter: [
      [[8, 7, 6, 5], [4]],
      [[8, 7, 6, 5], [3]],
    ],
    firstSlotGroups: [[8], [7, 5], [6]],
    topN: 1,
    numWorkers: 1,
    setProgress: vi.fn(),
  })
  const [browser] = solver.info.keys()
  solver.idle(browser)
  // The coordinator owns the table-backed graph. Workers need just the
  // specialized graphs of the configurations they actually evaluate.
  const init = messages.find((m) => m.ty === 'init')!
  expect(init.nodes).toEqual([])
  expect(init.slotLists).toEqual([
    [[0], [1, 3], [2]],
    [[0], [1]],
  ])
  const batch = messages.find((m) => m.ty === 'add')!
  expect(batch.works.map((w) => [w.ids, w.upperBound])).toEqual([
    [[1, 0], 6],
    [[1, 1], 6],
  ])
  expect(batch.graphs?.get(batch.works[0].graphId!)).toEqual([constant(6)])
  solver.onWorkerMsg(
    {
      ty: 'progress',
      computed: 4,
      skipped: 0,
      failed: 0,
      remaining: 0,
      total: 4,
      idle: false,
      builds: [{ ids: [1, 0], value: 6 }],
    },
    browser
  )
  expect(solver.progress).toMatchObject({ total: 8, skipped: 4, remaining: 0 })
  expect(await solver.results).toEqual([{ ids: [7, 4], value: 6 }])
})

test('rejects overlapping first-slot groups before dispatch can duplicate builds', () => {
  captureWorkerMessages()
  expect(
    () =>
      new Solver({
        nodes: [read({ q: 'score' }, 'sum')],
        minimum: [0],
        candidates: [
          [
            { id: 1, score: 2 },
            { id: 2, score: 1 },
          ],
        ],
        firstSlotGroups: [[1], [1, 2]],
        topN: 2,
        numWorkers: 1,
        setProgress: vi.fn(),
      })
  ).toThrow(/partition/)
})

test.each([1, 6])(
  'fixed set bonuses keep the original per-slot rounding of grouped scores for top %i',
  async (topN) => {
    const messages = captureWorkerMessages()
    const solver = new Solver({
      nodes: [
        prod(
          cmpGE(read({ q: 'set' }, 'sum'), 1, 0.1, 0),
          read({ q: 'score' }, 'sum')
        ),
      ],
      minimum: [0],
      candidates: [
        [{ id: 0, set: 1, score: 1 }, { id: 1, set: 1 }, { id: 2 }],
        [
          { id: 3, score: 5 },
          { id: 4, score: 4 },
        ],
      ],
      filter: [
        [
          [0, 1],
          [3, 4],
        ],
        [[2], [3, 4]],
      ],
      groupReadKeys: ['set'],
      topN,
      numWorkers: 1,
      setProgress: vi.fn(),
    })
    const [browser] = solver.info.keys()
    solver.idle(browser)
    const worker = new SolverWorker(messages.find((m) => m.ty === 'init')!)
    const batch = messages.find((m) => m.ty === 'add')!
    worker.add(batch.works, batch.graphs)
    while (worker.hasWork()) worker.compute()
    // Applying the multiplier after adding the two slots rounds one ULP higher.
    expect(worker.builds[0].value).toBe(1 * 0.1 + 5 * 0.1)
    solver.terminate('cancel')
    await expect(solver.results).rejects.toBe('cancel')
  }
)

test('a worker evaluates the best bound first even within a batch', async () => {
  const messages = captureWorkerMessages()
  const solver = new Solver({
    nodes: [read({ q: 'score' }, 'sum')],
    minimum: [Number.NEGATIVE_INFINITY],
    candidates: [
      [
        { id: 1, score: 1 },
        { id: 2, score: 2 },
        { id: 3, score: 9 },
      ],
      [{ id: 4, score: 1 }],
    ],
    filter: [
      [[1], [4]],
      [[2], [4]],
      [[3], [4]],
    ],
    topN: 1,
    numWorkers: 1,
    setProgress: vi.fn(),
  })
  const [browser] = solver.info.keys()
  solver.idle(browser)
  const init = messages.find((m) => m.ty === 'init')!
  const batch = messages.find((m) => m.ty === 'add')!
  expect(init.slotLists?.[1]).toEqual([[0]])
  expect(batch.works.map((w) => w.ids[1])).toEqual([0, 0])
  const worker = new SolverWorker(init)
  worker.add(batch.works)
  worker.compute()
  expect(worker.resetProgress().builds).toEqual([{ ids: [2, 0], value: 10 }])
  solver.idle(browser)
  expect(messages.at(-1)).toMatchObject({
    ty: 'add',
    works: [{ ids: [2, 0] }],
  })
  solver.terminate('cancel')
  await expect(solver.results).rejects.toBe('cancel')
})

test('a raised cutoff rejects lower groups on arrival and preserves ties', () => {
  const worker = new SolverWorker({
    nodes: [read({ q: 'score' }, 'sum')],
    minimum: [0],
    candidates: [
      [
        { id: 1, score: 9 },
        { id: 2, score: 10 },
      ],
    ],
    topN: 1,
  })
  worker.setOptThreshold(10)
  worker.add([
    { ids: [[1]], count: 1, upperBound: 9 },
    { ids: [[2]], count: 1, upperBound: 10 },
  ])
  expect(worker.resetProgress()).toMatchObject({ remaining: 1, skipped: 1 })
  worker.compute()
  expect(worker.resetProgress()).toMatchObject({
    remaining: 0,
    computed: 1,
    builds: [{ ids: [2], value: 10 }],
  })
})

test('a recipient can reject a donated partition using the original group bound', () => {
  const candidates = Array.from({ length: 6 }, () =>
    Array.from({ length: 10 }, (_, id) => ({ id, score: id }))
  )
  const makeWorker = () =>
    new SolverWorker({
      nodes: [read({ q: 'score' }, 'sum')],
      minimum: [0],
      candidates,
      topN: 1,
    })
  const donor = makeWorker()
  donor.add([
    {
      ids: candidates.map((slot) => slot.map((c) => c.id)),
      count: 1_000_000,
      upperBound: 54,
    },
  ])
  const recipient = makeWorker()
  recipient.setOptThreshold(55)
  recipient.add(donor.steal(500_000))
  expect(recipient.resetProgress()).toMatchObject({
    remaining: 0,
    skipped: 500_000,
  })
  donor.setOptThreshold(55)
  donor.compute()
  expect(donor.resetProgress()).toMatchObject({
    remaining: 0,
    skipped: 500_000,
  })
})

test('partitions with the same bonus share a graph without freezing their individual stats', async () => {
  const messages = captureWorkerMessages()
  const score = read({ q: 'score' }, 'sum')
  const solver = new Solver({
    nodes: [
      prod(
        cmpGE(read({ q: 'set' }, 'sum'), 1, sum(score), 0),
        cmpGE(read({ q: 'set' }, 'sum'), 2, 1, 1),
        1
      ),
    ],
    minimum: [1],
    candidates: [
      [
        { id: 1, set: 1, score: 1 },
        { id: 2, score: 0 },
      ],
      [
        { id: 3, set: 1, score: 2 },
        { id: 4, score: 10 },
      ],
    ],
    filter: [
      [[2], [4]],
      [[1], [3]],
      [[1], [4]],
      [[2], [3]],
    ],
    groupReadKeys: ['set'],
    topN: 3,
    numWorkers: 1,
    setProgress: vi.fn(),
  })
  expect(solver.progress).toMatchObject({ total: 4, skipped: 1 })
  const [browser] = solver.info.keys()
  solver.idle(browser)
  const batch = messages.find((m) => m.ty === 'add')!
  const [first, second] = batch.works
  expect(Number.isInteger(first.graphId)).toBe(true)
  expect(second.graphId).toBe(first.graphId)
  expect(batch.graphs).toEqual(new Map([[first.graphId, [score]]]))
  expect(first).not.toHaveProperty('nodes')
  const worker = new SolverWorker(messages.find((m) => m.ty === 'init')!)
  worker.add(batch.works, batch.graphs)
  while (worker.hasWork()) worker.compute()
  expect(worker.resetProgress().builds).toEqual([
    { ids: [0, 1], value: 11 },
    { ids: [0, 0], value: 3 },
  ])
  solver.terminate('cancel')
  await expect(solver.results).rejects.toBe('cancel')
})

test('workers receive only eligible choices and branches, including weaker choices required by a group', async () => {
  const messages = captureWorkerMessages()
  const score = read({ q: 'score' }, 'sum')
  const solver = new Solver({
    nodes: [cmpGE(read({ q: 'bonus' }, 'sum'), 1, 100, score)],
    minimum: [Number.NEGATIVE_INFINITY],
    candidates: [
      [
        { id: 1, score: 9 },
        { id: 2, score: 1 },
        { id: 3, bonus: 1 },
      ],
      [
        { id: 4, score: 1 },
        { id: 5, score: 20 },
      ],
    ],
    filter: [
      [[1], [4]],
      [[2], [5]],
    ],
    topN: 1,
    numWorkers: 1,
    setProgress: vi.fn(),
  })
  expect(messages[0]).toMatchObject({
    ty: 'init',
    nodes: [score],
    candidates: [
      [{ id: 0 }, { id: 1 }],
      [{ id: 0 }, { id: 1 }],
    ],
  })
  solver.terminate('cancel')
  await expect(solver.results).rejects.toBe('cancel')
})

test('impossible groups finish before worker startup, even when the union meets the limit', async () => {
  const Worker = vi.fn(
    class {
      postMessage() {}
    }
  )
  vi.stubGlobal('Worker', Worker)
  const solver = new Solver({
    nodes: [read({ q: 'score' }, 'sum')],
    minimum: [15],
    candidates: [
      [
        { id: 1, score: 10 },
        { id: 2, score: 1 },
      ],
      [
        { id: 3, score: 10 },
        { id: 4, score: 1 },
      ],
    ],
    filter: [
      [[1], [4]],
      [[2], [3]],
    ],
    topN: 1,
    numWorkers: 8,
    setProgress: vi.fn(),
  })
  expect(Worker).not.toHaveBeenCalled()
  await expect(solver.results).resolves.toEqual([])
  expect(solver.progress).toEqual({
    total: 2,
    remaining: 0,
    skipped: 2,
    computed: 0,
    failed: 0,
  })
})
test('a deferred configuration cannot stack mutually exclusive pair and four-piece bonuses', async () => {
  const messages = captureWorkerMessages()
  const keys = ['a', 'b', 'c', 'd', 'e', 'f']
  const slots = Array.from({ length: 6 }, () =>
    keys.map((q, id) => ({ id, [q]: 1 }))
  )
  const bonuses = keys.flatMap((q) => [
    cmpGE(read({ q }, 'sum'), 2, 1, 0),
    cmpGE(read({ q }, 'sum'), 4, 10, 0),
  ])
  const solver = new Solver({
    nodes: [sum(read({ q: 'base' }), ...bonuses)],
    minimum: [0],
    candidates: [[{ id: 0, base: 20 }, { id: 1 }], ...slots],
    firstSlotGroups: [[0], [1]],
    setBudget: { keys },
    topN: 1,
    numWorkers: 1,
    setProgress: vi.fn(),
  })
  const [browser] = solver.info.keys()
  solver.idle(browser)
  const batch = messages.find((m) => m.ty === 'add')!
  // A four-piece activates its own pair and leaves room for just one other.
  expect(batch.works[0].upperBound).toBeGreaterThanOrEqual(32)
  expect(batch.works[0].upperBound).toBeLessThan(33)
  solver.onWorkerMsg(
    {
      ty: 'progress',
      computed: 6 ** 6,
      skipped: 0,
      remaining: 0,
      failed: 0,
      total: 6 ** 6,
      idle: false,
      builds: [{ ids: [0, 0, 0, 0, 0, 1, 1], value: 32 }],
    },
    browser
  )
  expect(solver.progress.skipped).toBe(6 ** 6)
  expect(messages.filter((m) => m.ty === 'add')).toHaveLength(1)
  expect(await solver.results).toEqual([
    { ids: [0, 0, 0, 0, 0, 1, 1], value: 32 },
  ])
})
test('worker bounds skip prefixes needing multiple four-piece bonuses and keep cutoff ties', () => {
  const keys = ['a', 'b', 'c', 'd']
  const candidates = Array.from({ length: 6 }, (_, i) =>
    keys.slice(0, i === 5 ? 2 : 4).map((q, id) => ({ id, [q]: 1 }))
  )
  const config = {
    nodes: [sum(...keys.map((q) => cmpGE(read({ q }, 'sum'), 4, 10, 0)))],
    candidates,
    topN: 1,
    setBudget: { keys },
  }
  for (const cutoff of [11, 10]) {
    const worker = new SolverWorker({ ...config, minimum: [cutoff] })
    worker.add([
      {
        ids: candidates.map((slot) => slot.map((c) => c.id)),
        count: 4 ** 5 * 2,
      },
    ])
    while (worker.hasWork()) worker.compute()
    if (cutoff === 11) expect(worker.progress.computed).toBe(0)
    else expect(worker.builds).toEqual([{ ids: [0, 0, 0, 0, 0, 0], value: 10 }])
    expect(worker.progress.computed + worker.progress.skipped).toBe(4 ** 5 * 2)
  }
})

test('competing stats in one bucket cannot both supply their maximum to a product', async () => {
  const messages = captureWorkerMessages()
  const solver = new Solver({
    nodes: [prod(sum(1, read({ q: 'x' })), sum(1, read({ q: 'y' })))],
    candidates: [
      [
        { id: 0, x: 2 },
        { id: 1, y: 2 },
      ],
      [{ id: 2 }, { id: 3, x: 1, y: 1 }],
    ],
    filter: [
      [[0, 1], [2]],
      [[0, 1], [3]],
    ],
    topN: 2,
    minimum: [5],
    numWorkers: 1,
    setProgress: vi.fn(),
  })
  // The arithmetic mean in the first group is always 2, versus the
  // impossible box corner 3 * 3. Both real winners in the second score 8.
  expect(solver.progress).toMatchObject({ total: 4, skipped: 2, remaining: 2 })
  const [browser] = solver.info.keys()
  solver.idle(browser)
  const init = messages.find((m) => m.ty === 'init')!
  const batch = messages.find((m) => m.ty === 'add')!
  const worker = new SolverWorker(init)
  worker.add(batch.works, batch.graphs)
  while (worker.hasWork()) worker.compute()
  expect(worker.builds.map((b) => b.value)).toEqual([8, 8])
  solver.terminate('cancel')
  await expect(solver.results).rejects.toBe('cancel')
})
test('a capped bilinear factor and a positive fraction share a bucket budget', async () => {
  captureWorkerMessages()
  const x = read({ q: 'x' })
  const y = read({ q: 'y' })
  const solver = new Solver({
    nodes: [
      prod(
        sum(1, prod(min(1, x), y)),
        sumfrac(2, sum(2, prod(-1, read({ q: 'z' }))))
      ),
    ],
    candidates: [
      [
        { id: 0, x: 1 },
        { id: 1, y: 1 },
        { id: 2, z: 1 },
      ],
    ],
    filter: [[[0, 1, 2]]],
    topN: 1,
    minimum: [1],
    numWorkers: 1,
    setProgress: vi.fn(),
  })
  // Each build scores at most 2/3. The impossible corner scores 4/3.
  expect(solver.progress).toMatchObject({ total: 3, skipped: 3, remaining: 0 })
  expect(await solver.results).toEqual([])
})

test('a deferred product cannot spend the same slots on high stats and incompatible set bonuses', async () => {
  const messages = captureWorkerMessages()
  const keys = ['a', 'b', 'c']
  const slots = Array.from({ length: 6 }, () => [
    { id: 0, a: 1 },
    { id: 1, b: 1 },
    { id: 2, c: 1, power: 1 },
  ])
  const solver = new Solver({
    nodes: [
      prod(
        sum(1, read({ q: 'base' }), read({ q: 'power' })),
        sum(1, ...keys.slice(0, 2).map((q) => cmpGE(read({ q }), 4, 1, 0)))
      ),
    ],
    candidates: [[{ id: 0, base: 20 }, { id: 1 }], ...slots],
    firstSlotGroups: [[0], [1]],
    setBudget: { keys },
    topN: 1,
    minimum: [0],
    numWorkers: 1,
    setProgress: vi.fn(),
  })
  const [browser] = solver.info.keys()
  solver.idle(browser)
  // 4 matching and two offsets yield (1+20+2)*2. The other configuration
  // is below that cutoff even though the naive box gives 7*3.
  const batch = messages.find((m) => m.ty === 'add')!
  expect(batch.works[0].upperBound).toBeGreaterThanOrEqual(46)
  expect(batch.works[0].upperBound).toBeLessThan(51)
  solver.terminate('cancel')
  await expect(solver.results).rejects.toBe('cancel')
})

test('a product cutoff includes the last bit from per-slot affine rounding', async () => {
  const messages = captureWorkerMessages()
  const cutoff = 0.1 * 2 + 0.1 * 7
  const solver = new Solver({
    nodes: [prod(prod(0.1, read({ q: 'x' })), read({ q: 'y' }))],
    candidates: [
      [
        { id: 0, x: 2, y: 1 },
        { id: 1, x: 1, y: 0 },
      ],
      [
        { id: 2, x: 7 },
        { id: 3, x: 0 },
      ],
    ],
    filter: [
      [
        [0, 1],
        [2, 3],
      ],
    ],
    topN: 1,
    minimum: [cutoff],
    numWorkers: 1,
    setProgress: vi.fn(),
  })
  expect(solver.progress.remaining).toBeGreaterThan(0)
  const [browser] = solver.info.keys()
  solver.idle(browser)
  const worker = new SolverWorker(messages.find((m) => m.ty === 'init')!)
  const batch = messages.find((m) => m.ty === 'add')!
  worker.add(batch.works, batch.graphs)
  while (worker.hasWork()) worker.compute()
  expect(worker.builds[0].value).toBe(cutoff)
  solver.terminate('cancel')
  await expect(solver.results).rejects.toBe('cancel')
})
test('a set budget is ignored for columns that can coexist on one candidate', async () => {
  const keys = ['a', 'b']
  const messages = captureWorkerMessages()
  const solver = new Solver({
    nodes: [sum(...keys.map((q) => cmpGE(read({ q }), 4, 1, 0)))],
    candidates: Array.from({ length: 4 }, () => [
      { id: 1, a: 1, b: 1 },
      { id: 2 },
    ]),
    filter: [Array.from({ length: 4 }, () => [1, 2])],
    setBudget: { keys },
    topN: 1,
    minimum: [2],
    numWorkers: 1,
    setProgress: vi.fn(),
  })
  expect(solver.progress.remaining).toBeGreaterThan(0)
  expect(messages.some((m) => m.ty === 'init')).toBe(true)
  solver.terminate('cancel')
  await expect(solver.results).rejects.toBe('cancel')
})
