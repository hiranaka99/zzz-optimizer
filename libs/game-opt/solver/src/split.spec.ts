import { cmpGE, prod, read, sum } from '@genshin-optimizer/pando/engine'
import { buildCount } from './common.js'
import { splitSubwork } from './split.js'
import { Worker } from './worker.js'

test('high-variance splits have individual bounds, with the strongest child popped first', () => {
  const candidates = Array.from({ length: 6 }, (_, slot) =>
    Array.from({ length: slot === 5 ? 12 : 13 }, (_, id) => ({
      id,
      stat: slot === 5 ? id * 100 : id,
    }))
  )
  const work = {
    nodes: [read({ q: 'stat' })],
    minimum: [0],
    candidates,
    count: buildCount(candidates),
  }
  const chunks = splitSubwork(work, new Worker({ ...work, topN: 13 }))
  if (!Array.isArray(chunks)) throw new Error('expected multiple chunks')
  expect(chunks.map((chunk) => chunk.upperBound)).toEqual([260, 560, 860, 1160])
  expect(chunks.reduce((sum, chunk) => sum + chunk.count, 0)).toBe(work.count)
})

test('a maximum filter on the objective does not cancel the high-variance slot', () => {
  const candidates = Array.from({ length: 6 }, (_, slot) =>
    Array.from({ length: slot === 5 ? 2 : 18 }, (_, id) => ({
      id,
      stat: slot === 5 ? id * 939 : id,
    }))
  )
  const stat = read({ q: 'stat' })
  const work = {
    nodes: [stat, prod(-1, stat)],
    minimum: [0, -1000],
    candidates,
    count: buildCount(candidates),
  }
  const chunks = splitSubwork(work, new Worker({ ...work, topN: 18 }))
  if (!Array.isArray(chunks)) throw new Error('expected multiple chunks')
  expect(chunks.map((chunk) => chunk.upperBound)).toEqual([85, 1024])
})

test.each([
  ['crit_', 0.5, 0.01],
  ['crit_', 0.8, 0.01],
  ['def', 1000, 10],
  ['set', 2, 1],
] as const)(
  'a shared %s threshold at %s leaves the high-variance slot first',
  (key, gate, roll) => {
    const candidates = Array.from({ length: 6 }, (_, slot) =>
      Array.from({ length: 14 }, (_, id) => ({
        id,
        score: slot === 4 ? id * 100 : id,
        [key]:
          key === 'set'
            ? id % 2
            : slot === 4
              ? id * roll * 10
              : (id % 7) * roll,
      }))
    )
    const work = {
      nodes: [sum(read({ q: 'score' }), cmpGE(read({ q: key }), gate, 5, 0))],
      minimum: [0],
      candidates,
      count: buildCount(candidates),
    }
    const chunks = splitSubwork(work, new Worker({ ...work, topN: 14 }))
    if (!Array.isArray(chunks)) throw new Error('expected multiple chunks')
    expect(chunks.map((chunk) => chunk.candidates[4].length)).toEqual([
      4, 4, 4, 2,
    ])
    expect(chunks.reduce((sum, chunk) => sum + chunk.count, 0)).toBe(work.count)
  }
)

test('categorical gates split before continuous stats and an omitted flag means zero', () => {
  const candidates = Array.from({ length: 6 }, (_, slot) =>
    Array.from({ length: 12 }, (_, id) => ({
      id,
      stat: id * 100,
      ...(slot === 5 && id % 2 ? { flag: 1 } : {}),
    }))
  )
  const work = {
    nodes: [sum(read({ q: 'stat' }), cmpGE(read({ q: 'flag' }), 1, 5, 0))],
    minimum: [0],
    candidates,
    count: buildCount(candidates),
  }
  const chunks = splitSubwork(work, new Worker({ ...work, topN: 12 }))
  if (!Array.isArray(chunks)) throw new Error('expected multiple chunks')
  expect(chunks.map((chunk) => chunk.upperBound)).toEqual([6500, 6605])
  expect(chunks.map((chunk) => chunk.count)).toEqual([
    work.count / 2,
    work.count / 2,
  ])
})

test('a child reuses untouched ranges and dominance when both stats stay increasing', () => {
  let reads = 0
  const candidates = Array.from({ length: 6 }, (_, slot) =>
    Array.from({ length: 12 }, (_, id) => ({
      id,
      get x() {
        if (slot === 0) ++reads
        return id * (slot === 5 ? 1000 : 1)
      },
      y: 100 - id,
    }))
  )
  const work = {
    nodes: [prod(read({ q: 'x' }), read({ q: 'y' }))],
    minimum: [0],
    candidates,
    count: buildCount(candidates),
  }
  const worker = new Worker({ ...work, topN: 1 })
  const chunks = splitSubwork(work, worker)
  if (!Array.isArray(chunks)) throw new Error('expected multiple chunks')
  reads = 0
  const leaf = splitSubwork(chunks[0], worker)
  expect(leaf).toMatchObject({ count: work.count / 4 })
  expect(reads).toBe(0)
})

test('shared buckets reuse affine columns without mixing different fixed multipliers', () => {
  let reads = 0
  const shared = [1, 2, 3].map((id) => ({
    id,
    get x() {
      ++reads
      return id
    },
    y: 4 - id,
  }))
  const bonuses = [2, 2, 0.5].map((scale, id) => ({ id, scale }))
  const nodes = [
    sum(prod(read({ q: 'x' }), read({ q: 'scale' })), read({ q: 'y' })),
  ]
  const minimum = [0]
  const worker = new Worker({
    nodes,
    minimum,
    candidates: [shared, bonuses],
    topN: 1,
  })
  function group(i: number) {
    const leaf = splitSubwork(
      {
        nodes,
        minimum,
        count: shared.length,
        candidates: [shared, [bonuses[i]]],
      },
      worker
    )
    if (Array.isArray(leaf)) throw new Error('expected a leaf')
    return leaf.candidates[0].map((c) => c.id)
  }
  expect(group(0)).toEqual([3])
  reads = 0
  expect(group(1)).toEqual([3])
  expect(reads).toBe(0)
  expect(group(2)).toEqual([1])
})

test('shared buckets reuse comparisons until a different bonus changes stat directions', () => {
  let reads = 0
  const shared = [1, 2, 3].map((id) => ({
    id,
    get x() {
      ++reads
      return id
    },
    y: 4 - id,
  }))
  const bonuses = [0, 0, 1].map((flag, id) => ({ id, flag }))
  const x = read({ q: 'x' })
  const nodes = [cmpGE(read({ q: 'flag' }), 1, x, prod(x, read({ q: 'y' })))]
  const minimum = [0]
  const worker = new Worker({
    nodes,
    minimum,
    candidates: [shared, bonuses],
    topN: 1,
  })
  function group(i: number) {
    const leaf = splitSubwork(
      {
        nodes,
        minimum,
        count: shared.length,
        candidates: [shared, [bonuses[i]]],
      },
      worker
    )
    if (Array.isArray(leaf)) throw new Error('expected a leaf')
    return leaf.candidates[0].map((c) => c.id)
  }
  expect(group(0)).toEqual([1, 2, 3])
  reads = 0
  expect(group(1)).toEqual([1, 2, 3])
  expect(reads).toBe(0)
  expect(group(2)).toEqual([3])
})

test('unrestricted splitting balances flat and percentage ranges and ignores numeric metadata', () => {
  const candidates = Array.from({ length: 6 }, () =>
    Array.from({ length: 12 }, (_, id) => ({
      id,
      ignored: 50000 - id,
      flat: id === 0 ? 1500 : 900 + 100 * id,
      percent: id === 0 ? 0.11 : 0.01,
    }))
  )
  const work = {
    nodes: [prod(read({ q: 'flat' }), read({ q: 'percent' }))],
    minimum: [Number.NEGATIVE_INFINITY],
    candidates,
    count: buildCount(candidates),
  }
  const worker = new Worker({ ...work, topN: 12 })
  const chunks = splitSubwork(work, worker)
  if (!Array.isArray(chunks)) throw new Error('expected multiple chunks')
  const ids = chunks.flatMap((chunk) => chunk.candidates[0].map((c) => c.id))
  // The full percentage range plus half the flat range beats flat alone.
  expect(ids.at(-1)).toBe(0)
  expect(ids).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0])
  expect(chunks.reduce((sum, chunk) => sum + chunk.count, 0)).toBe(work.count)
})
