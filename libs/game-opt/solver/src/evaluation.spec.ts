import {
  addCustomOperation,
  cmpEq,
  cmpGE,
  computeCndRanges,
  custom,
  lookup,
  max,
  min,
  prepareGroupedGraph,
  prod,
  read,
  subscript,
  sum,
  sumfrac,
} from '@genshin-optimizer/pando/engine'
import { compileBound } from './branchBounds.js'
import { buildCount } from './common.js'
import { Worker, type WorkerConfig } from './worker.js'

function search(config: WorkerConfig) {
  const worker = new Worker(config)
  const ids = config.candidates.map((slot) => slot.map((c) => c.id))
  worker.add([{ ids, count: buildCount(ids) }])
  while (worker.hasWork()) worker.compute()
  return worker
}

const x = read({ q: 'x' })
const y = read({ q: 'y' })

const total = sum(x, y)
test.each([
  [
    'threshold',
    cmpGE(total, 5, min(6, total), -1),
    (n: number) => (n >= 5 ? Math.min(6, n) : -1),
  ],
  [
    'subscript',
    prod(-1, subscript(total, [2, 4, 3, 0, -6, -8, 1, -6])),
    (n: number) => [-2, -4, -3, 0, 6, 8, -1, 6][n],
  ],
  [
    'constant lookup',
    lookup(
      subscript(total, ['a', 'b', 'a', 'b', 'c', 'c', 'c', 'c']),
      { a: -1, c: 7 },
      -2
    ),
    (n: number) => [-1, -2, -1, -2, 7, 7, 7, 7][n],
  ],
  [
    'lookup',
    lookup(cmpGE(total, 6, 'high', 'low'), {
      high: total,
      low: sum(-1, total),
    }),
    (n: number) => (n >= 6 ? n : n - 1),
  ],
  [
    'constant match',
    cmpEq(max(4, total), 4, 0, 9),
    (n: number) => (n > 4 ? 9 : 0),
  ],
  [
    'match',
    cmpEq(total, 5, -10, prod(-1, min(0, sum(2, prod(-1, total))))),
    (n: number) => (n === 5 ? -10 : Math.max(0, n - 2)),
  ],
] as const)(
  'prunes %s branches while keeping the earliest ties',
  (_, target, score) => {
    const outer = [4, 0, 3].map((x, id) => ({ id, x }))
    const inner = [0, 1, 2, 3].map((y, id) => ({ id, y }))
    const worker = search({
      nodes: [target],
      minimum: [Number.NEGATIVE_INFINITY],
      candidates: [outer, inner],
      topN: 3,
    })
    const expected = outer.flatMap((a) =>
      inner.map((b) => {
        return { ids: [a.id, b.id], value: score(a.x + b.y) }
      })
    )
    const report = worker.resetProgress()
    expect(report.builds).toEqual(
      expected.sort((a, b) => b.value - a.value).slice(0, 3)
    )
    expect(report.skipped).toBeGreaterThan(0)
    expect(report.computed + report.skipped).toBe(expected.length)
  }
)

test.each([
  [sum(x, y), 9],
  [min(x, y), 4],
  [max(x, y), 5],
  [prod(x, y), 20],
  [sumfrac(x, y), 4 / 7],
  [sumfrac(prod(-1, x), prod(-1, y)), 4 / 7],
  [sumfrac(x, prod(-1, y)), Number.POSITIVE_INFINITY],
  [prod(-1, sumfrac(x, y)), -1 / 6],
] as const)(
  'group and generated prefix bounds agree for %o',
  (node, expected) => {
    const slots = [
      [
        { id: 0, x: 1, y: 3 },
        { id: 1, x: 4, y: 5 },
      ],
    ]
    const ranges = slots.map(computeCndRanges)
    const graph = prepareGroupedGraph([node], slots, 'q', [
      Number.NEGATIVE_INFINITY,
    ])
    expect(graph.forGroup(ranges).upperBound(ranges)).toBe(expected)
    const bound = compileBound(node, 'upper')!
    const upper = new Function(bound.code + ';return upper')()
    const args = bound.keys.flatMap((key) => [
      ranges[0][key].min,
      ranges[0][key].max,
    ])
    expect(upper(...args)).toBe(expected)
  }
)

test('preserves guarded scores and tie order for NaN and out-of-bounds indices', () => {
  const index = subscript(total, [0, 1, 2, -1, Number.NaN, 4, 0, 1])
  const worker = search({
    nodes: [
      cmpGE(index, 0, cmpGE(index, 3, -7, subscript(index, [2, 3, 5])), 11),
    ],
    minimum: [Number.NEGATIVE_INFINITY],
    candidates: [
      [4, 0].map((x, id) => ({ id, x })),
      [0, 1, 2, 3].map((y, id) => ({ id, y })),
    ],
    topN: 3,
  })
  expect(worker.builds).toEqual([
    { ids: [0, 0], value: 11 },
    { ids: [1, 3], value: 11 },
    { ids: [1, 2], value: 5 },
  ])
})

test('preserves a late NaN index when the other indices select a single value', () => {
  const worker = search({
    nodes: [cmpGE(subscript(x, [3, 4]), 0, 1, 7)],
    minimum: [Number.NEGATIVE_INFINITY],
    candidates: [
      [
        { id: 0, x: 1 },
        { id: 1, x: Number.NaN },
      ],
    ],
    topN: 1,
  })
  expect(worker.builds).toEqual([{ ids: [1], value: 7 }])
})

test('keeps the fallback when a subscript condition can go out of bounds', () => {
  const worker = search({
    nodes: [cmpGE(subscript(total, [3, 4, 5]), 0, 1, 7)],
    minimum: [Number.NEGATIVE_INFINITY],
    candidates: [
      [0, 1].map((x, id) => ({ id, x })),
      [0, 1, 2, 3].map((y, id) => ({ id, y })),
    ],
    topN: 2,
  })
  expect(worker.builds).toEqual([
    { ids: [0, 3], value: 7 },
    { ids: [1, 2], value: 7 },
  ])
})

test.each([
  [-2, 0],
  [2, 3],
  [0.2, 0.8],
  [Number.NaN, Number.NaN],
])(
  'does not cut off a subscript with an invalid index range [%s, %s]',
  (lo, hi) => {
    const bound = compileBound(prod(-1, subscript(x, [1, 2, 3])), 'upper')!
    const upper = new Function(bound.code + ';return upper')()
    expect(upper(lo, hi)).toBe(Number.POSITIVE_INFINITY)
  }
)

test('a stat threshold prunes impossible prefixes of a positive product', () => {
  const stat = prod(sum(1, total), read({ q: 'z' }))
  const worker = search({
    nodes: [stat, cmpGE(stat, 12, 1, 0)],
    minimum: [Number.NEGATIVE_INFINITY, 1],
    candidates: [
      [3, 0].map((x, id) => ({ id, x })),
      [3, 0].map((y, id) => ({ id, y })),
      [1, 2, 3, 4].map((z, id) => ({ id, z })),
    ],
    topN: 16,
  })
  const report = worker.resetProgress()
  expect(worker.builds.map((b) => b.value)).toEqual([
    28, 21, 16, 16, 14, 12, 12,
  ])
  expect(report.skipped).toBeGreaterThan(0)
  expect(report.computed + report.skipped).toBe(16)
})

test('scores a two-build suffix directly and still rejects failed constraints', () => {
  const worker = search({
    nodes: [prod(total, read({ q: 'bonus' })), cmpGE(total, 2, 1, 0)],
    minimum: [Number.NEGATIVE_INFINITY, 1],
    candidates: [
      [{ id: 0, x: 4 }, { id: 1 }],
      [{ id: 2 }],
      [
        { id: 3, y: 1, bonus: 2 },
        { id: 4, y: 2, bonus: 1 },
      ],
    ],
    topN: 2,
  })
  expect(worker.resetProgress()).toMatchObject({
    skipped: 0,
    computed: 4,
    failed: 1,
    builds: [
      { ids: [0, 2, 3], value: 10 },
      { ids: [0, 2, 4], value: 6 },
    ],
  })
})

test('checks stat filters before scoring builds outside the objective domain', () => {
  addCustomOperation('positiveBonus', {
    range: ([r]) => r,
    monotonicity: () => [{ inc: true, dec: false }],
    calc: ([bonus]) => {
      if (bonus === 0) throw new Error('positive bonus required')
      return bonus
    },
  })
  const bonus = read({ q: 'bonus' })
  const worker = search({
    nodes: [custom('positiveBonus', bonus), bonus],
    minimum: [Number.NEGATIVE_INFINITY, 1],
    candidates: [
      [{ id: 1 }, { id: 2, bonus: 1 }],
      [{ id: 3 }, { id: 4, bonus: 1 }],
    ],
    topN: 5,
  })
  expect(worker.resetProgress()).toMatchObject({
    failed: 1,
    builds: [
      { ids: [2, 4], value: 2 },
      { ids: [1, 4], value: 1 },
      { ids: [2, 3], value: 1 },
    ],
  })
})

test('skips impossible prefixes while keeping the epsilon-inclusive stat limits', () => {
  const stat = read({ q: 'a' })
  const candidates = Array.from({ length: 4 }, () =>
    [0, 0.1, 0.2].map((a, id) => ({ id, a }))
  )
  const worker = search({
    nodes: [prod(stat, sum(0.7, prod(-1, stat))), stat, prod(-1, stat)],
    minimum: [Number.NEGATIVE_INFINITY, 0.3 - 1e-7, -0.3 - 1e-7],
    candidates,
    topN: 81,
  })
  const report = worker.resetProgress()
  const expected = []
  for (const a of candidates[0])
    for (const b of candidates[1])
      for (const c of candidates[2])
        for (const d of candidates[3]) {
          if (a.id + b.id + c.id + d.id !== 3) continue
          const value = a.a + b.a + c.a + d.a
          expected.push({
            ids: [a.id, b.id, c.id, d.id],
            value: value * (0.7 - value),
          })
        }
  expect(report.builds).toEqual(expected.sort((a, b) => b.value - a.value))
  expect(report.skipped).toBeGreaterThan(0)
  expect(report.computed + report.skipped).toBe(81)
  expect(report.failed + report.builds!.length).toBe(report.computed)
  expect(report.remaining).toBe(0)
})

test('keeps only the earliest top builds and raises the cutoff before reporting', () => {
  const worker = search({
    nodes: [read({ q: 'a' })],
    minimum: [Number.NEGATIVE_INFINITY],
    candidates: [
      [
        { id: 2, a: 2 },
        { id: 3, a: 3 },
      ],
      [
        { id: 5, a: 2 },
        { id: 6, a: 3 },
      ],
    ],
    topN: 2,
  })
  expect(worker.minimum[0]).toBe(5)
  expect(worker.builds).toEqual([
    { ids: [3, 6], value: 6 },
    { ids: [2, 6], value: 5 },
  ])
})

test('bounds both signs of a product against the live cutoff without losing later winners', () => {
  const worker = search({
    nodes: [prod(read({ q: 'a' }), read({ q: 'b' }))],
    minimum: [Number.NEGATIVE_INFINITY],
    candidates: [
      [-9, 0, 10].map((a, id) => ({ id, a })),
      [-4, 0, 5].map((b, id) => ({ id, b })),
      [-1, 0, 1].map((a, id) => ({ id, a, b: a })),
    ],
    topN: 2,
  })
  const report = worker.resetProgress()
  expect(report.builds).toEqual([
    { ids: [2, 2, 2], value: 66 },
    { ids: [0, 0, 0], value: 50 },
  ])
  expect(report.skipped).toBeGreaterThan(0)
  expect(report.computed + report.skipped).toBe(27)
})

test('scores sparse read keys in slot order with double precision', () => {
  const worker = search({
    nodes: [prod(read({ q: "agent's atk" }), read({ q: 'bonus' }))],
    minimum: [Number.NEGATIVE_INFINITY],
    candidates: [
      [
        { id: 1, "agent's atk": 1.000000001 },
        { id: 2, "agent's atk": 1 },
      ],
      [
        { id: 3, bonus: 2 },
        { id: 4, bonus: 1 },
      ],
      [{ id: 5 }, { id: 6, "agent's atk": 0.5 }],
    ],
    topN: 3,
  })
  expect(worker.resetProgress().builds).toEqual([
    { ids: [1, 3, 6], value: 3.000000002 },
    { ids: [2, 3, 6], value: 3 },
    { ids: [1, 3, 5], value: 2.000000002 },
  ])
})

test('prunes capped damage with a decreasing defence multiplier and matches brute force', () => {
  const attack = [100, 0, 150].map((atk, id) => ({ id, atk }))
  const defence = [12, -2, 20].map((def, id) => ({ id, def }))
  const critical = [0.8, 1, 1.1].map((crit, id) => ({ id, crit, def: id }))
  const worker = search({
    nodes: [
      prod(
        sum(max(0, read({ q: 'atk' })), 1),
        sumfrac(100, max(read({ q: 'def' }), 0)),
        min(1, read({ q: 'crit' }))
      ),
    ],
    minimum: [Number.NEGATIVE_INFINITY],
    candidates: [attack, defence, critical],
    topN: 3,
  })
  const expected = []
  for (const a of attack)
    for (const b of defence)
      for (const c of critical)
        expected.push({
          ids: [a.id, b.id, c.id],
          value:
            (a.atk + 1) *
            (100 / (100 + Math.max(0, b.def + c.def))) *
            Math.min(1, c.crit),
        })
  const report = worker.resetProgress()
  expect(report.builds).toEqual(
    expected.sort((a, b) => b.value - a.value).slice(0, 3)
  )
  expect(report.skipped).toBeGreaterThan(0)
  expect(report.computed + report.skipped).toBe(27)
})
