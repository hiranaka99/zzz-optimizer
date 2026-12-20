import {
  addCustomOperation,
  cmpEq,
  cmpGE,
  compile,
  computeCndRanges,
  custom,
  lookup,
  max,
  min,
  type NumTagFree,
  prepareGroupedGraph,
  prod,
  read,
  subscript,
  sum,
  sumfrac,
} from '@genshin-optimizer/pando/engine'
import { compileBound } from './branchBounds.js'
import { buildCount } from './common.js'
import { type Evaluator, evaluate } from './evaluation.js'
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

test('a tiny group reuses shared values for each build beyond 256 combinations', () => {
  let visits = 0
  addCustomOperation('countTiny', {
    range: ([r]) => r,
    monotonicity: () => [{ inc: true, dec: false }],
    calc: ([value]) => {
      visits++
      return value
    },
  })
  const shared = custom('countTiny', x)
  const slot = Array.from({ length: 300 }, (_, id) => ({ id, x: id }))
  const cache = new Map<string, Evaluator>()
  const { results } = evaluate([sum(shared, shared)], [0], [slot], 1, 0, cache)
  expect(results).toEqual([{ ids: [299], value: 598 }])
  expect(visits).toBe(300)
  expect(cache.size).toBe(0)
})

test('a positive fraction and a negated filter need only the favorable endpoints', () => {
  const score = prod(sumfrac(100, max(0, x)), prod(-1, y))
  const bound = compileBound(score, 'upper', {
    minimum: () => 0,
    maximum: () => 10,
  })!
  const upper = new Function(bound.code + ';return upper')()
  expect(upper(10, 2)).toBe((100 / 110) * -2)
  expect(upper.length).toBe(2)
  expect(bound.code.match(/\//g)).toHaveLength(1)
  expect(bound.code.match(/\*/g)).toHaveLength(2)
})

test('a varying positive fraction keeps the higher rounded score at the lower numerator', () => {
  const bound = compileBound(sumfrac(x, 0.118), 'upper', {
    minimum: () => 1,
  })!
  const upper = new Function(bound.code + ';return upper')()
  // The numerator one ULP above 1 rounds its quotient down by one ULP.
  expect(upper(1 + Number.EPSILON)).toBeGreaterThanOrEqual(0.8944543828264759)
  expect(bound.code.match(/\//g)).toHaveLength(1)
})

test('a possible NaN arm cannot force a surrounding threshold', () => {
  const score = cmpGE(cmpGE(x, 1, Number.NaN, 1), 0, 0, 100)
  const bound = compileBound(score, 'upper')!
  const upper = new Function(bound.code + ';return upper')()
  expect(upper(0, 1)).toBe(100)
})

test('a fractional index between valid integers can win at a cutoff', () => {
  const score = sum(
    prod(5, x),
    cmpGE(subscript(total, [1, 1, 1, 1]), 0, 0, 100)
  )
  const cache = new Map<string, Evaluator>()
  for (const offset of [1, 0.5]) {
    const slots = [
      Array.from({ length: 8 }, (_, id) => ({ id, x: id % 2 ? 0 : 2 })),
      Array.from({ length: 48 }, (_, id) => ({
        id,
        y: [1, offset, 0][id % 3],
      })),
    ]
    const ranges = slots.map(computeCndRanges)
    const graph = prepareGroupedGraph([score], slots, 'q', [50])
    const { results, skipped } = evaluate([score], [50], slots, 1, 50, cache)
    if (offset === 1) {
      expect(graph.upperBound(ranges)).toBeUndefined()
      expect(skipped).toBe(384)
    } else {
      expect.soft(graph.upperBound(ranges)).toBeGreaterThanOrEqual(110)
      expect(results).toEqual([{ ids: [0, 1], value: 110 }])
    }
  }
})

test('a missing lookup key can win through a surrounding threshold', () => {
  const key = cmpGE(total, 2, 'known', 'unknown')
  const score = sum(prod(5, x), cmpGE(lookup(key, { known: 1 }), 0, 0, 100))
  const slots = [
    Array.from({ length: 8 }, (_, id) => ({ id, x: id % 2 ? 0 : 2 })),
    Array.from({ length: 48 }, (_, id) => ({ id, y: id % 2 })),
  ]
  const minimum = [Number.NEGATIVE_INFINITY]
  const ranges = slots.map(computeCndRanges)
  const graph = prepareGroupedGraph([score], slots, 'q', minimum)
  expect.soft(graph.upperBound(ranges)).toBeGreaterThanOrEqual(100)
  expect(
    evaluate([score], minimum, slots, 1, minimum[0], new Map()).results
  ).toEqual([{ ids: [1, 0], value: 100 }])
})

test('a late high-variance slot warms the cutoff before expanding low-variance choices', () => {
  const slots = [
    Array.from({ length: 700 }, (_, id) => ({ id, x: id < 10 ? id / 100 : 0 })),
    Array.from({ length: 10 }, (_, id) => ({ id, x: id / 100 })),
    [0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((x, id) => ({ id, x })),
  ]
  const { results, skipped } = evaluate([x], [0], slots, 3, 0, new Map())
  expect(results).toEqual([
    { ids: [9, 9, 9], value: 90.18 },
    { ids: [8, 9, 9], value: 90.17 },
    { ids: [9, 8, 9], value: 90.17 },
  ])
  expect(skipped).toBeGreaterThanOrEqual(63_000)
})

test('reversed six-slot loops load each column once and only reorder safe integer sums', () => {
  const cache = new Map<string, Evaluator>()
  for (const [terms, value] of [
    [[1, 2, 3, 4, 5, 6], 21],
    [[0.1, 0.2, 0.3, 1, 1, 1], 3.6],
    [[2 ** 53, 1, -(2 ** 53), 1, 1, 1], 3],
  ] as const) {
    const slots = terms.map((term, i) =>
      Array.from({ length: 8 }, (_, id) => ({
        id,
        x: term,
        y: id * 2 ** i,
      }))
    )
    const { results } = evaluate(
      [y, x, prod(-1, x)],
      [0, value, -value],
      slots,
      1,
      0,
      cache
    )
    expect(results).toEqual([{ ids: [7, 7, 7, 7, 7, 7], value: 441 }])
    const source = [...cache.values()].at(-1)!.toString()
    expect(source.match(/c\d+\[i\d+\]/g)).toHaveLength(12)
  }
})

test('a reversed traversal keeps the one-ulp winner at an inclusive cutoff', () => {
  const slots = [
    [0, 0.1, 0.1, 0.1, ...Array<number>(40).fill(0)],
    [0, -1, 0.2, 0.2, ...Array<number>(40).fill(-1)],
    [0.3, -100, 0.3, -90, ...Array<number>(40).fill(-90)],
  ].map((values) => values.map((x, id) => ({ id, x })))
  // 0.3 + 0.2 + 0.1 rounds down. Both bounds and leaves must add the
  // high-variance slot last, even though its loop is outermost.
  const cutoff = 0.6000000000000001
  const { results, skipped } = evaluate(
    [x],
    [cutoff],
    slots,
    3,
    cutoff,
    new Map()
  )
  expect(results).toEqual([
    { ids: [1, 2, 0], value: cutoff },
    { ids: [1, 2, 2], value: cutoff },
    { ids: [1, 3, 0], value: cutoff },
  ])
  expect(skipped).toBeGreaterThan(0)
})

test('tiny groups and compiled groups match exhaustive scoring and input-order ties', () => {
  const tier = subscript(x, ['normal', 'rare', 'rare', 'normal', 'bonus'])
  const score = prod(
    sumfrac(sum(0.1, x), 3),
    lookup(tier, { rare: cmpEq(y, 3, 5, 2), bonus: 2 }, 1),
    cmpEq(tier, 'normal', -1, cmpGE(total, 5, 1, 0))
  )
  const nodes = [score, total, prod(-1, y)]
  const minimum = [Number.NEGATIVE_INFINITY, 4, -7]
  const reference = compile(nodes, 'q', 2)
  const outer = [4, 1, 0, 3, 2].map((x, id) => ({ id, x }))
  const inner = Array.from({ length: 10 }, (_, y) => ({ id: y, y }))
  const expected = outer
    .flatMap((a) =>
      inner.flatMap((b) => {
        const [value, stat, limit] = reference([a, b])
        return stat >= 4 && limit >= -7 && value >= 0
          ? [{ ids: [a.id, b.id], value }]
          : []
      })
    )
    .sort((a, b) => b.value - a.value)

  const cache = new Map<string, Evaluator>()
  for (const topN of [1, 3, 8, 50]) {
    const { results } = evaluate(nodes, minimum, [outer, inner], topN, 0, cache)
    expect(results).toEqual(expected.slice(0, topN))
  }
  expect(cache.size).toBe(0)
  const larger = [
    ...inner,
    ...Array.from({ length: 60 }, (_, i) => ({ id: i + 10, y: i + 10 })),
  ]
  for (const topN of [1, 3, 8, 50]) {
    const { results } = evaluate(
      nodes,
      minimum,
      [outer, larger],
      topN,
      0,
      cache
    )
    expect(results).toEqual(expected.slice(0, topN))
  }
  expect(cache.size).toBe(1)
})

test('out-of-range numeric reads keep the same NaN score in both evaluators', () => {
  const score = subscript(x, [7])
  const cache = new Map<string, Evaluator>()
  for (const count of [1, 360]) {
    const slot = Array.from({ length: count }, (_, id) => ({ id, x: 2 }))
    const { results } = evaluate(
      [score],
      [Number.NEGATIVE_INFINITY],
      [slot],
      count,
      Number.NEGATIVE_INFINITY,
      cache
    )
    expect(results[0]).toEqual({ ids: [0], value: Number.NaN })
  }
})

test('64 set pairs share one evaluator across folded stats and filter cutoffs', () => {
  const cache = new Map<string, Evaluator>()
  const four = Array.from({ length: 8 }, (_, id) => ({
    id,
    bonus: (id + 1) / 10,
  }))
  const two = Array.from({ length: 8 }, (_, id) => ({ id, flat: id + 1 }))
  const outer = [0, 1, 2, 3].map((x, id) => ({ id, x }))
  const inner = Array.from({ length: 100 }, (_, y) => ({ id: y, y }))
  const graph = prepareGroupedGraph(
    [sum(total, read({ q: 'bonus' }), read({ q: 'flat' })), prod(-1, total)],
    [four, two, outer, inner],
    'q',
    [Number.NEGATIVE_INFINITY, -19],
    ['bonus', 'flat']
  )
  for (const a of four)
    for (const b of two) {
      const candidates = [[a], [b], outer, inner]
      const { nodes } = graph.forGroup(candidates.map(computeCndRanges))
      const cap = 5 + a.id + b.id
      const { results } = evaluate(
        nodes,
        [Number.NEGATIVE_INFINITY, -cap],
        candidates,
        2,
        Number.NEGATIVE_INFINITY,
        cache
      )
      expect(results).toEqual([
        { ids: [a.id, b.id, 0, cap], value: cap + a.bonus + b.flat },
        { ids: [a.id, b.id, 1, cap - 1], value: cap + a.bonus + b.flat },
      ])
    }
  expect(cache.size).toBe(1)
})

test('rebinds equal constants, read columns and static lookup tables independently on reuse', () => {
  const cache = new Map<string, Evaluator>()
  for (const [key, a, b, label] of [
    ['x', 2, 2, 'left'],
    ['z', 3, 7, "right's"],
  ] as const) {
    const stat = read({ q: key })
    const score = sum(
      prod(stat, a),
      lookup(subscript(y, [label, 'other']), { [label]: b, other: 1 }),
      cmpEq(sum(stat, y), a, b, 0)
    )
    const outer = [1, 0, 3].map((n, id) => ({ id, [key]: n }))
    const inner = Array.from({ length: 120 }, (_, id) => ({ id, y: id % 2 }))
    const { results } = evaluate(
      [score],
      [Number.NEGATIVE_INFINITY],
      [outer, inner],
      2,
      0,
      cache
    )
    expect(results).toEqual([
      { ids: [2, 0], value: key === 'x' ? 8 : 23 },
      { ids: [2, 2], value: key === 'x' ? 8 : 23 },
    ])
  }
  expect(cache.size).toBe(1)
})

test('with no prefix bounds even signed bonuses and reversed thresholds share one evaluator', () => {
  const cache = new Map<string, Evaluator>()
  const candidates = [Array.from({ length: 360 }, (_, x) => ({ id: x, x }))]
  for (const [yes, no, best] of [
    [2, -1, 5],
    [-2, 1, 0],
    [1, 2, 0],
  ] as const) {
    const { results } = evaluate(
      [cmpGE(x, 5, yes, no)],
      [Number.NEGATIVE_INFINITY],
      candidates,
      1,
      Number.NEGATIVE_INFINITY,
      cache
    )
    expect(results).toEqual([{ ids: [best], value: Math.max(yes, no) }])
  }
  expect(cache.size).toBe(1)
})

test('warm bounds keep late winners when signs, table entries or preferred arms change', () => {
  const cache = new Map<string, Evaluator>()
  for (const signed of [false, true]) {
    const outer = [5, 0, 3].map((x, id) => ({
      id,
      x,
      factor: signed ? -x : x,
    }))
    const inner = Array.from({ length: 120 }, (_, id) => ({ id, y: id % 10 }))
    const factor = signed ? -2 : 2
    const table = signed ? [-3, -1] : [1, 3]
    const index = cmpGE(x, 3, 0, 1)
    const selector = subscript(index, signed ? ['b', 'c'] : ['a', 'a'])
    for (const target of [
      prod(read({ q: 'factor' }), y),
      prod(factor, total),
      cmpGE(total, 5, signed ? 1 : 10, signed ? 10 : 1),
      prod(subscript(index, table), sum(y, 1)),
      prod(lookup(selector, { a: 1, b: -3, c: -1 }), sum(y, 1)),
    ]) {
      const score = compile([target], 'q', 2)
      const expected = outer
        .flatMap((a) =>
          inner.map((b) => ({
            ids: [a.id, b.id],
            value: score([a, b])[0],
          }))
        )
        .sort((a, b) => b.value - a.value)
        .slice(0, 4)
      const { results } = evaluate(
        [target],
        [Number.NEGATIVE_INFINITY],
        [outer, inner],
        4,
        expected[3].value,
        cache
      )
      expect(results).toEqual(expected)
    }
  }
})

test('six-slot groups reuse one compilation across all priority orders and inner constants', () => {
  const cache = new Map<string, Evaluator>()
  const compiled = new Set<Evaluator>()
  function run(order: number[], remaining: number[]) {
    if (remaining.length) {
      for (const n of remaining)
        run(
          [...order, n],
          remaining.filter((v) => v !== n)
        )
      return
    }
    const slots = order.map((n) => [0, 1, n].map((x, id) => ({ id, x })))
    for (const fixed of [false, true]) {
      if (fixed) slots[5] = [0, 1, 2].map((id) => ({ id, x: order[5] }))
      const { results } = evaluate([x], [0], slots, 1, 0, cache)
      expect(results).toEqual([
        { ids: [2, 2, 2, 2, 2, fixed ? 0 : 2], value: 27 },
      ])
      for (const run of cache.values()) compiled.add(run)
    }
  }
  run([], [2, 3, 4, 5, 6, 7])
  expect(compiled.size).toBe(1)
})

test('a worker retains the recently reused evaluator when the cache fills', () => {
  const cache = new Map<string, Evaluator>()
  const candidates = [Array.from({ length: 360 }, (_, id) => ({ id, x: id }))]
  function run(terms: number) {
    const node = sum(x, ...Array<number>(terms).fill(1))
    const { results } = evaluate(
      [node],
      [Number.NEGATIVE_INFINITY],
      candidates,
      1,
      Number.NEGATIVE_INFINITY,
      cache
    )
    expect(results).toEqual([{ ids: [359], value: 359 + terms }])
  }
  for (let i = 0; i < 256; ++i) run(i)
  const [first, second] = cache.values()
  run(0)
  run(256)
  expect(cache.size).toBe(256)
  expect([...cache.values()]).toContain(first)
  expect([...cache.values()]).not.toContain(second)
})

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
    // Keep the product above the interpreter cutoff to exercise prefix bounds.
    const inner = Array.from({ length: 120 }, (_, id) => ({ id, y: id % 4 }))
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
    const args = bound.args.map(({ key, side }) =>
      side === 'lo' ? ranges[0][key].min : ranges[0][key].max
    )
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
      [1, 2, 3, 4, ...Array<number>(80).fill(0)].map((z, id) => ({ id, z })),
    ],
    topN: 16,
  })
  const report = worker.resetProgress()
  expect(worker.builds.map((b) => b.value)).toEqual([
    28, 21, 16, 16, 14, 12, 12,
  ])
  expect(report.skipped).toBeGreaterThan(0)
  expect(report.computed + report.skipped).toBe(336)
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

test('compiled shared guards cache NaN and missing entries without creating per-build functions', () => {
  const entry = subscript(x, [Number.NaN, 3])
  const guarded = cmpGE(entry, 0, entry, 5)
  const score = lookup(
    cmpGE(x, 0, 'use', 'skip'),
    {
      use: sum(guarded, guarded),
    },
    0
  )
  const slot = Array.from({ length: 360 }, (_, id) => ({
    id,
    x: (id % 4) - 1,
  }))
  const cache = new Map<string, Evaluator>()
  const { results } = evaluate([score], [0], [slot], 3, 0, cache)
  expect(results).toEqual([
    { ids: [1], value: 10 },
    { ids: [3], value: 10 },
    { ids: [5], value: 10 },
  ])
  const [run] = cache.values()
  const source = run.toString()
  expect(
    source.slice(source.indexOf('for(let'), source.indexOf('return{failed'))
  ).not.toContain('=>')
})

test('deeply shared guarded formulas avoid exponential source expansion', () => {
  const cache = new Map<string, Evaluator>()
  for (const factor of [2, 3]) {
    let node: NumTagFree = prod(x, factor)
    for (let i = 0; i < 13; ++i) node = sum(node, node)
    const slot = Array.from({ length: 360 }, (_, id) => ({ id, x: id % 2 }))
    const { results } = evaluate(
      [cmpGE(x, 1, node, 0)],
      [0],
      [slot],
      1,
      0,
      cache
    )
    expect(results).toEqual([{ ids: [1], value: factor * 8192 }])
    for (const run of cache.values())
      expect(run.toString().length).toBeLessThan(100_000)
  }
})

test.each([2, 360])(
  'only scores the chosen threshold, match and lookup arms for %i builds',
  (count) => {
    addCustomOperation('guardedBonus' + count, {
      range: ([r]) => r,
      monotonicity: () => [{ inc: true, dec: false }],
      calc: ([bonus]) => {
        if (bonus === 0) throw new Error('positive bonus required')
        return bonus
      },
    })
    const bonus = custom('guardedBonus' + count, x)
    const score = sum(
      cmpGE(x, 1, bonus, 0),
      cmpEq(x, 0, 0, prod(2, bonus)),
      lookup(cmpGE(x, 1, 'high', 'low'), { high: sum(3, bonus) }, 0)
    )
    const slot = Array.from({ length: count }, (_, id) => ({
      id,
      x: id === 1 ? 1 : 0,
    }))
    const worker = search({
      nodes: [score],
      minimum: [0],
      candidates: [slot],
      topN: count,
    })
    expect(worker.builds.slice(0, 2)).toEqual([
      { ids: [1], value: 7 },
      { ids: [0], value: 0 },
    ])
    // Reusing a guarded dependency in the objective must not force it
    // before the filter rejects the zero-bonus candidates.
    expect(
      evaluate([bonus, score], [0, 1], [slot], 1, 0, new Map()).results
    ).toEqual([{ ids: [1], value: 1 }])
  }
)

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
    [0, 0.1, 0.2, 10, 20].map((a, id) => ({ id, a }))
  )
  const worker = search({
    nodes: [prod(stat, sum(0.7, prod(-1, stat))), stat, prod(-1, stat)],
    minimum: [Number.NEGATIVE_INFINITY, 0.3 - 1e-7, -0.3 - 1e-7],
    candidates,
    topN: 625,
  })
  const report = worker.resetProgress()
  const expected = []
  for (const a of candidates[0])
    for (const b of candidates[1])
      for (const c of candidates[2])
        for (const d of candidates[3]) {
          if (
            Math.max(a.id, b.id, c.id, d.id) > 2 ||
            a.id + b.id + c.id + d.id !== 3
          )
            continue
          const value = a.a + b.a + c.a + d.a
          expected.push({
            ids: [a.id, b.id, c.id, d.id],
            value: value * (0.7 - value),
          })
        }
  expect(report.builds).toEqual(expected.sort((a, b) => b.value - a.value))
  expect(report.skipped).toBeGreaterThan(0)
  expect(report.computed + report.skipped).toBe(625)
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
      [-9, 0, 10, -1, 1, 2, 3, ...Array<number>(30).fill(0)].map((a, id) => ({
        id,
        a,
      })),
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
  expect(report.computed + report.skipped).toBe(333)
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
  const attack = [
    100,
    0,
    150,
    10,
    20,
    30,
    40,
    ...Array<number>(30).fill(0),
  ].map((atk, id) => ({ id, atk }))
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
  expect(report.computed + report.skipped).toBe(expected.length)
})
