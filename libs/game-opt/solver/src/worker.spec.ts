import { prod, read, sum } from '@genshin-optimizer/pando/engine'
import type { Progress } from './common.js'
import { buildCount } from './common.js'
import { Worker } from './worker.js'

type ID = any

test('a late broadcast cannot lower a stronger local cutoff', () => {
  const worker = new Worker({
    nodes: [read({ q: 'score' }, 'sum')],
    minimum: [0],
    candidates: [
      [
        { id: 1, score: 9 },
        { id: 2, score: 8 },
      ],
    ],
    topN: 1,
  })
  worker.add([{ ids: [[1]], count: 1 }])
  worker.compute()
  worker.resetProgress()
  worker.setOptThreshold(7)
  expect(worker.minimum[0]).toBe(9)
  worker.setOptThreshold(10)
  worker.setOptThreshold(8)
  expect(worker.minimum[0]).toBe(10)
  expect(worker.resetProgress().builds).toEqual([])
})

test('queued groups are pruned with the latest broadcast before evaluation', () => {
  const worker = new Worker({
    nodes: [read({ q: 'score' }, 'sum')],
    minimum: [0],
    candidates: [
      [
        { id: 1, score: 9 },
        { id: 2, score: 8 },
      ],
    ],
    topN: 2,
  })
  worker.add([{ ids: [[1, 2]], count: 2 }])
  worker.setOptThreshold(9)
  worker.compute()
  expect(worker.resetProgress()).toMatchObject({
    computed: 1,
    skipped: 1,
    remaining: 0,
    builds: [{ ids: [1], value: 9 }],
  })
})

test('a better score prunes weaker groups in the same slice before reporting', () => {
  const worker = new Worker({
    nodes: [read({ q: 'score' }, 'sum')],
    minimum: [0],
    candidates: [
      [
        { id: 1, score: 9 },
        { id: 2, score: 8 },
        { id: 3, score: 7 },
      ],
    ],
    topN: 1,
  })
  for (const id of [1, 2, 3]) worker.add([{ ids: [[id]], count: 1 }])
  while (worker.hasWork()) worker.compute()
  expect(worker.resetProgress()).toMatchObject({
    computed: 1,
    skipped: 2,
    remaining: 0,
    builds: [{ ids: [1], value: 9 }],
  })
})

test('a warmed evaluator handles fresh candidates without compiling again', () => {
  const worker = new Worker({
    nodes: [read({ q: 'score' }, 'sum')],
    minimum: [0],
    candidates: [
      [
        { id: 1, score: 9 },
        { id: 2, score: 8 },
        { id: 3, score: 8.5 },
        { id: 4, score: 10 },
      ],
    ],
    topN: 4,
  })
  worker.add([{ ids: [[1, 2]], count: 2 }])
  worker.compute()
  worker.setOptThreshold(8)
  worker.add([{ ids: [[3, 4]], count: 2 }])
  try {
    vi.stubGlobal(
      'Function',
      new Proxy(Function, {
        construct() {
          throw new Error('Unexpected dynamic compilation after warmup')
        },
      })
    )
    worker.compute()
  } finally {
    vi.unstubAllGlobals()
  }
  expect(worker.resetProgress().builds).toEqual([
    { ids: [4], value: 10 },
    { ids: [1], value: 9 },
    { ids: [3], value: 8.5 },
    { ids: [2], value: 8 },
  ])
})

test('one large remaining group can be shared without losing or repeating builds', () => {
  const candidates = Array.from({ length: 6 }, () =>
    Array.from({ length: 10 }, (_, id) => ({ id, score: id }))
  )
  const makeWorker = () =>
    new Worker({
      nodes: [read({ q: 'score' }, 'sum')],
      minimum: [0],
      candidates,
      topN: 1,
    })
  const donor = makeWorker()
  const ids = candidates.map((slot) => slot.map((c) => c.id))
  donor.add([{ ids, count: buildCount(ids) }])
  const recipient = makeWorker()
  recipient.add(donor.steal(500_000))
  expect(donor.progress.remaining).toBe(500_000)
  expect(recipient.progress.remaining).toBe(500_000)
  // The two halves have distinct optima.
  const reports = [donor, recipient].map((worker) => {
    while (worker.hasWork()) worker.compute()
    return worker.resetProgress()
  })
  expect(reports.map(total)).toEqual([500_000, 500_000])
  expect(reports.map((r) => r.builds[0].value).sort()).toEqual([49, 54])
})

test('Worker', () => {
  const readA = read({ q: 'a' }, 'sum')
  const readB = read({ q: 'b' }, 'sum')
  const nodes = [prod(readA, sum(readB, 2))]
  const candidates = [...Array(7)].map((_) => [
    ...[...Array(10)].map((_, i) => ({ id: `t${i}` as ID, a: i, b: 10 - i })),
    ...[...Array(9)].map((_, i) => ({ id: `b${i}` as ID, a: i, b: 9 - i })),
  ])
  const ids = candidates.map((cnds) => cnds.map((c) => c.id))
  const worker = new Worker({
    nodes,
    minimum: [Number.NEGATIVE_INFINITY],
    candidates,
    topN: 1,
  })

  worker.add([{ ids, count: buildCount(ids) }])
  expect(total(worker.progress)).toEqual(buildCount(ids))

  const report = worker.resetProgress()
  expect(report.computed).toEqual(0) // compute during `worker.compute` only
  let totalProgress = report.skipped
  let rem = report.remaining

  while (worker.hasWork()) {
    worker.compute()

    const report = worker.resetProgress()
    expect(total(report)).toEqual(rem)
    totalProgress += report.computed + report.skipped
    rem = report.remaining
  }

  const { builds } = worker.resetProgress()
  expect(totalProgress).toEqual(buildCount(ids))
  expect(builds.length).toEqual(1)
  expect(builds[0].ids).toHaveLength(7)
  expect(builds[0].value).toEqual(36 * 36)
})

function total(progress: Progress): number {
  return progress.computed + progress.skipped + progress.remaining
}
