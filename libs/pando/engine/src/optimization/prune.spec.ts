import type { NumTagFree } from '../node'
import {
  cmpEq,
  cmpGE,
  constant,
  custom,
  lookup,
  max,
  min,
  prod,
  read,
  subscript,
  sum,
  sumfrac,
} from '../node'
import { addCustomOperation, type Monotonicity, type Range } from '../util'
import { prepareGroupedGraph } from './grouped'
import {
  type Candidate,
  prune,
  pruneBranches,
  pruneRange,
  reaffine,
  State,
} from './prune'
import { RangePlan } from './ranges'

const r0 = read({ q: 'c0' })
const r1 = read({ q: 'c1' })
const r2 = read({ q: 'c2' })
const r4 = read({ q: 'c4' })

test('a complete lookup only excludes its fallback for valid table indices', () => {
  const score = lookup(subscript(r0, ['a', 'b']), { a: 2, b: 3 })
  const plan = new RangePlan([score], 'q')
  const index = plan.indices.get(score)!
  plan.prepare([{ c0: { min: 0, max: 1, integer: true } }])
  expect(plan.maxs[index]).toBe(3)
  plan.prepare([{ c0: { min: 0, max: 1 } }], 0)
  plan.evaluate({ c0: 0.5 })
  expect(plan.maxs[index]).toBeNaN()
  plan.evaluate({ c0: 1 })
  expect(plan.maxs[index]).toBe(3)
})

test('min and max preserve a potentially missing lookup arm', () => {
  const value = lookup(cmpGE(r0, 1, 'a', 'b'), { a: 2 })
  const nodes = [min(value, 3), max(value, 1)]
  const state = new State(
    nodes,
    [],
    [
      [
        { id: 0, c0: 0 },
        { id: 1, c0: 1 },
      ],
    ],
    'q'
  )
  pruneBranches(state)
  expect(state.nodes).toEqual(nodes)
})

addCustomOperation('sqrt', {
  range: ([r]) => {
    const candidates = [r.min * r.min, r.max * r.max]
    if (r.min <= 0 && 0 <= r.max) candidates.push(0)
    return { min: Math.min(...candidates), max: Math.max(...candidates) }
  },
  monotonicity: ([r]) => {
    const result = { inc: true, dec: true }
    if (r.min < 0) result.inc = false
    if (r.max > 0) result.dec = false
    return [result]
  },
  calc: ([x]) => (x as number) * (x as number),
})

test('a stat shared by every candidate in the slot is evaluated once per prepare', () => {
  let calls = 0
  addCustomOperation('fixedStat', {
    range: ([x]) => {
      calls++
      return x
    },
    monotonicity: () => [{ inc: true, dec: false }],
    calc: ([x]) => x,
  })
  const score = sum(custom('fixedStat', r0), r1)
  const plan = new RangePlan([score], 'q')
  const index = plan.indices.get(score)!
  plan.prepare(
    [
      { c0: { min: 0.1, max: 0.1 } },
      { c0: { min: 0.2, max: 0.2 }, c1: { min: 0, max: 1 } },
      { c0: { min: 0.3, max: 0.3 } },
    ],
    1
  )
  plan.evaluate({ c0: 0.2 })
  expect(plan.maxs[index]).toBe(0.6000000000000001)
  plan.evaluate({ c0: 0.2, c1: 1 })
  expect(plan.maxs[index]).toBe(1.6)
  expect(calls).toBe(1)
})

test('a range plan reuses invariant table bounds and refreshes them when the slot changes', () => {
  let scans = 0
  const table = [4, 17, -2, 9]
  Object.defineProperty(table, 1, {
    get: () => {
      scans++
      return 17
    },
  })
  const score = sum(subscript(r0, table), r1)
  const plan = new RangePlan([score], 'q')
  const index = plan.indices.get(score)!
  const slots: Record<string, Range>[] = [
    { c0: { min: 0, max: 3, integer: true } },
    { c1: { min: 1, max: 5 } },
  ]
  plan.prepare(slots, 1)
  for (const c1 of [1, 3, 5]) {
    plan.evaluate({ c1 })
    expect([plan.mins[index], plan.maxs[index]]).toEqual([-2 + c1, 17 + c1])
  }
  plan.prepare(slots)
  plan.evaluate()
  expect([plan.mins[index], plan.maxs[index]]).toEqual([-1, 22])
  for (const c0 of [
    { min: -1, max: 3 },
    { min: 0, max: 4 },
    { min: Number.NaN, max: 3 },
  ]) {
    plan.prepare([{ c0 }])
    plan.evaluate()
    expect(plan.mins[index]).toBeNaN()
    expect(plan.maxs[index]).toBeNaN()
  }
  expect(scans).toBe(1)
  plan.prepare(slots, 0)
  plan.evaluate({ c0: 3 })
  expect([plan.mins[index], plan.maxs[index]]).toEqual([10, 14])
  plan.evaluate({ c0: 2 })
  expect([plan.mins[index], plan.maxs[index]]).toEqual([-1, 3])
  plan.prepare([{ c0: { min: 0, max: 0 } }])
  plan.evaluate()
  expect([plan.mins[index], plan.maxs[index]]).toEqual([4, 4])
})

describe('pruning', () => {
  const candidates = [
    [
      { id: 1, c0: 0, c1: 3, c2: 4 },
      { id: 2, c0: 6, c1: 2, c2: 6 },
      { id: 3, c0: 10, c1: 1, c2: 6 },
    ],
  ]
  test('specialized groups share scans for an unchanged index range', () => {
    let scans = 0
    const table = [7, 2, 8, 3]
    Object.defineProperty(table, 2, {
      get: () => {
        scans++
        return 8
      },
    })
    const graph = prepareGroupedGraph(
      [sum(subscript(r1, table), r2)],
      candidates,
      'q',
      [0],
      ['c2']
    )
    for (const bonus of [4, 6]) {
      const slots = [
        {
          c1: { min: 1, max: 3, integer: true },
          c2: { min: bonus, max: bonus },
        },
      ]
      expect(graph.forGroup(slots).upperBound(slots)).toBe(8 + bonus)
    }
    expect(scans).toBe(1)
  })
  test('group specialization drops zero bonuses without regrouping fractional sums', () => {
    const target = sum(sum(r0, 0.1), cmpGE(r2, 5, 3, 0), 0.2, 0)
    const graph = prepareGroupedGraph([target], candidates, 'q', [0], ['c2'])
    const group = graph.forGroup([{ c2: { min: 4, max: 4 } }])
    expect(group.nodes).toEqual([sum(sum(r0, 0.1), 0.2)])
    expect(group.upperBound([{ c0: { min: 0, max: 0.3 } }])).toBe(
      0.6000000000000001
    )
  })
  test('variable set counts fold guaranteed and unreachable bonuses while retaining off-piece choices', () => {
    const graph = prepareGroupedGraph(
      [sum(cmpGE(r0, 4, 10, 0), cmpGE(r1, 4, 100, 0), cmpGE(r1, 2, 1, 0))],
      [
        [
          { id: 1, c0: 6 },
          { id: 2, c1: 6 },
        ],
      ],
      'q',
      [0],
      ['c0', 'c1']
    )
    const slots = [{ c0: { min: 4, max: 6 }, c1: { min: 0, max: 2 } }]
    const group = graph.forGroup(slots)
    expect(group.upperBound(slots)).toBe(11)
    expect(group.nodes).toEqual([sum(10, cmpGE(r1, 2, 1, 0))])
  })
  test('reaffine', () => {
    const nodes = [
      prod(7, sum(r0, prod(3, r1), 6), sum(r0, r1, 2)),
      constant(11),
      sum(r0, prod(3, 4, 5)),
      sum(r0, sum(3, 4, 5)),
      sum(r0, 77),
    ]
    const state = new State(nodes, [], candidates, 'q')
    state.progress = false
    reaffine(state)
    expect(state.progress).toBe(true)
    // Normally the reaffined keys are unspecified, but since the current
    // algorithm is deterministic, we can just run it and note the keys
    // [c0, c1, c4] = [c0 + 3c1, c0 + c1, c0]
    expect(state.candidates).toEqual([
      [
        { id: 1, c0: 9, c1: 3, c4: 0 },
        { id: 2, c0: 12, c1: 8, c4: 6 },
        { id: 3, c0: 13, c1: 11, c4: 10 },
      ],
    ])
    expect(state.nodes).toEqual([
      prod(7, sum(6, r0), sum(2, r1)),
      constant(11),
      sum(60, r4),
      sum(12, r4),
      sum(77, r4),
    ])
  })
  test('pruneBranches', () => {
    const nodes = [
      cmpGE(r2, 4, r0, r1),
      cmpGE(r2, 7, r0, r1),
      cmpGE(r1, 2, r0, r1), // can't prune
      min(r0, r1, r2),
      max(r0, r1, r2),
      cmpEq(1, 1, r0, r1),
      lookup(subscript(2, ['a', 'b', 'c']), { a: 0, b: 11, c: 22 }),
    ]
    const state = new State(nodes, [], candidates, 'q')
    state.progress = false
    pruneBranches(state)
    expect(state.progress).toBe(true)
    expect(state.nodes.length).toEqual(nodes.length)
    expect(state.nodes[0]).toBe(r0)
    expect(state.nodes[1]).toBe(r1)
    expect(state.nodes[2]).toBe(nodes[2])
    expect(state.nodes[3]).toEqual(min(r0, r1))
    expect(state.nodes[4]).toEqual(max(r0, r2))
    expect(state.nodes[5]).toBe(r0)
    expect(state.nodes[6]).toEqual(constant(22))
  })
  test('an impossible constraint discards the entire search even when the objective can tie', () => {
    const slots = [...candidates, [{ id: 4, c0: 1, c1: 10 }]]
    const result = prune([r0, prod(-1, r1)], slots, 'q', [11, -10], 1)
    expect(result.candidates).toEqual([[], []])
    expect(slots[0]).toHaveLength(3)
  })
  test('later uncapped gains dominate, but capped, filter-only and rounded ties keep input order', () => {
    const slot = [
      { id: 8, c0: 1, c1: 1 },
      { id: 7, c0: 2, c1: 2 },
      { id: 6, c0: 3, c1: 3 },
    ]
    const ranks = [new Map(slot.map(({ id }, i) => [id, i])), new Map([[0, 0]])]
    function survivors(score: NumTagFree, peer = 0) {
      return prune(
        [score, r1],
        [slot, [{ id: 0, c0: peer }]],
        'q',
        [0, 1],
        2,
        ranks
      )
        .candidates[0].map((c) => c.id)
        .sort()
    }
    expect(survivors(prod(r0, sum(1, min(1, r1))))).toEqual([6, 7])
    expect(survivors(min(1, r0))).toEqual([7, 8])
    expect(survivors(r0, 2 ** 55)).toEqual([7, 8])
  })
  test('group dominance trades flat for percentage only beyond the rounding margin', () => {
    const items: Candidate[] = [
      { id: 0, c0: 9, c1: 0.01 },
      { id: 1, c1: 0.125 },
      { id: 2, c0: 12.5 + 2 ** -49 },
    ]
    const ranks = new Map(items.map(({ id }, i) => [id, i]))
    const score = sum(prod(100, sum(1, r1)), r0)
    const graph = prepareGroupedGraph([score], [items], 'q', [0])
    // Both later choices round to 112.5. Preserve their input order and
    // keep the original candidate columns for evaluation.
    const kept = graph.pruneSlot(items, graph.ranges[0], 1, ranks)
    expect(kept.map((c) => c.id).sort()).toEqual([1, 2])
    expect(kept).toContain(items[1])
    const filtered = prepareGroupedGraph([score, r1], [items], 'q', [0, 0.1])
    expect(filtered.pruneSlot(items, graph.ranges[0], 1, ranks)).toContain(
      items[1]
    )
  })
  test('a projected gain lost to intermediate underflow cannot replace the best choice', () => {
    const items: Candidate[] = [
      { id: 1, c0: 0.4 },
      { id: 2, c1: 1e-16 },
      { id: 3, c0: 1, c1: -1e-15 },
    ]
    // The first product rounds to zero before the large factor is applied.
    const score = sum(prod(r0, Number.MIN_VALUE, 1e308), r1)
    const graph = prepareGroupedGraph([score], [items], 'q', [0])
    expect(graph.pruneSlot(items, graph.ranges[0], 1)).toContain(items[1])
  })
  test('a later stat improvement can tie at one peer value while winning at another', () => {
    const items = [
      { id: 8, c0: 0 },
      { id: 7, c0: 1 },
    ]
    const ranks = [
      new Map([
        [8, 0],
        [7, 1],
      ]),
      new Map([
        [0, 0],
        [1, 1],
      ]),
    ]
    for (const [score, peers] of [
      [r0, [{ id: 0, c0: 2 ** 53 }, { id: 1 }]],
      [min(1, r0), [{ id: 0, c0: 1 }, { id: 1 }]],
      [
        sum(prod(r0, r1), r2),
        [
          { id: 0, c1: 1 },
          { id: 1, c2: 2 },
        ],
      ],
    ] as const) {
      expect(
        prune([score], [items, [...peers]], 'q', [0], 1, ranks).candidates[0]
      ).toContainEqual(items[0])
    }
  })
  test('dominance pruning leaves slots with at most topN choices untouched', () => {
    const small = [
      { id: 4, c0: 1 },
      { id: 5, c0: 2 },
    ]
    const result = prune(
      [r0],
      [...candidates, small],
      'q',
      [Number.NEGATIVE_INFINITY],
      2
    )
    expect(result.candidates[0].map((c) => c.id)).toEqual([3, 2])
    expect(result.candidates[1]).toBe(small)
  })
  test('unknown bounds keep constraints active and only reject provably failing choices', () => {
    const slots: Candidate[][] = [
      [{ id: 1, c1: -2 }, { id: 2 }],
      [{ id: 3, c1: -2 }, { id: 4 }],
    ]
    const state = new State([r0, sumfrac(1, r1)], [0, 1], slots, 'q')
    pruneRange(state, 1)
    expect(state.candidates).toEqual([[{ id: 2 }], [{ id: 4 }]])
  })
  test('a tied build survives fractional peer sums in slot order', () => {
    const slots: Candidate[][] = [
      [{ id: 1, c0: 0.1 }, { id: 2 }],
      [{ id: 3, c0: 0.2 }],
      [{ id: 4, c0: 0.3 }],
    ]
    const state = new State([r0], [0.6000000000000001], slots, 'q')
    pruneRange(state, 1)
    expect(state.candidates).toEqual([[slots[0][0]], slots[1], slots[2]])
  })
  test('splitting a simplified result reuses the final dominance analysis', () => {
    let analyses = 0
    addCustomOperation('increasing', {
      range: ([x]) => x,
      monotonicity: () => {
        analyses++
        return [{ inc: true, dec: false }]
      },
      calc: ([x]) => x,
    })
    const target = custom('increasing', r0)
    const result = prune([sum(0, target)], candidates, 'q', [0], 1, [
      new Map([
        [1, 0],
        [2, 1],
        [3, 2],
      ]),
    ])
    expect(result.nodes).toEqual([target])
    expect(result.monotonicities.get('c0')).toEqual({ inc: true, dec: false })
    expect(analyses).toBe(1)
  })
  test('opposite uses of separate reads for one stat cannot dominate each other', () => {
    const target = sum(min(r0, 9), sumfrac(1, read({ q: 'c0' })))
    const result = prune([target], candidates, 'q', [0], 1)
    expect(result.monotonicities.get('c0')).toEqual({ inc: false, dec: false })
    expect(result.candidates[0]).toEqual(candidates[0])
  })
  test('pruneRanges', () => {
    const nodes = [sum(1, r2), r0, r1, prod(r1, r2)]
    const minimum = [Number.NEGATIVE_INFINITY, 5, 0]
    const state = new State(nodes, minimum, candidates, 'q')
    state.progress = false
    pruneRange(state, 1)
    expect(state.progress).toBe(true)
    // Keep `nodes[0]` because it's a "required" constraint
    // Skip `nodes[2]` because the minimum is always met
    expect(state.nodes).toEqual([nodes[0], nodes[1], nodes[3]])
    expect(state.minimum).toEqual([minimum[0], minimum[1]])

    expect(state.candidates.length).toEqual(1)
    expect(state.candidates[0].length).toEqual(2)
    expect(state.candidates[0][0]).toBe(candidates[0][1])
    expect(state.candidates[0][1]).toBe(candidates[0][2])
  })
})
describe('state', () => {
  const nodes = [
    sum(r0, r1, r2),
    prod(r0, r1, r2),
    min(r0, r1, r2),
    max(r0, r1, r2),
    cmpEq(r2, 3, r0, r1),
    cmpGE(r2, 3, r0, r1),
    sumfrac(r0, r1),
    subscript(r0, [44, 2, 3, 4, 5, 22, 7, 8]),
    lookup(subscript(r0, ['a', 'b', 'c']), { a: r1, b: r2, c: 6 }),
    custom('sqrt', sum(r0, -3)),
  ]

  const candidates: Candidate[][] = [
    [
      { id: 1, c1: 10, c2: 4 },
      { id: 2, c0: 3, c1: 9, c2: 4 },
    ],
    [
      { id: 3, c0: 4, c1: 1, c2: 4 },
      { id: 4, c0: 2, c2: 4 },
    ],
  ]
  const state = new State(nodes, [], candidates, 'q')

  test('sparse slots include zero only for omitted stats, independent of order', () => {
    const choices: Candidate[] = [
      { id: 1, c0: 2, c1: 5 },
      { id: 2, c0: 3, c2: -4 },
      { id: 3, c0: 1, c1: 7, c2: -2 },
    ]
    const state = new State(
      [r0, r1, r2],
      [],
      [choices, choices.slice().reverse()],
      'q'
    )
    for (const range of state.cndRanges) {
      expect(range['c0']).toEqual({ min: 1, max: 3, integer: true })
      expect(range['c1']).toEqual({ min: 0, max: 7, integer: true })
      expect(range['c2']).toEqual({ min: -4, max: 0, integer: true })
    }
  })
  test('candidate ranges include stats and exclude opaque IDs', () => {
    const { cndRanges } = state
    expect(cndRanges.length).toEqual(candidates.length)
    expect(cndRanges[0]).toEqual({
      c0: { min: 0, max: 3, integer: true },
      c1: { min: 9, max: 10, integer: true },
      c2: { min: 4, max: 4, integer: true },
    })
    expect(cndRanges[1]).toEqual({
      c0: { min: 2, max: 4, integer: true },
      c1: { min: 0, max: 1, integer: true },
      c2: { min: 4, max: 4, integer: true },
    })
  })
  test('node ranges', () => {
    const { nodeRanges } = state
    expect(nodeRanges.get(r0)).toEqual({ min: 2, max: 7 })
    expect(nodeRanges.get(r1)).toEqual({ min: 9, max: 11 })
    expect(nodeRanges.get(r2)).toEqual({ min: 8, max: 8 })
    expect(nodeRanges.get(nodes[0])).toEqual({ min: 19, max: 26 }) // sum(r0, r1, r2)
    expect(nodeRanges.get(nodes[1])).toEqual({ min: 144, max: 616 }) // prod(r0, r1, r2)
    expect(nodeRanges.get(nodes[2])).toEqual({ min: 2, max: 7 }) // min(r0, r1, r2)
    expect(nodeRanges.get(nodes[3])).toEqual({ min: 9, max: 11 }) // max(r0, r1, r2)
    expect(nodeRanges.get(nodes[4])).toEqual({ min: 2, max: 11 }) // r2 == 3 ? r0 : r1
    expect(nodeRanges.get(nodes[5])).toEqual({ min: 2, max: 7 }) // r2 is always >= 3
    expect(nodeRanges.get(nodes[6])).toEqual({ min: 2 / 13, max: 7 / 16 }) // r0 / (r0 + r1)
    expect(nodeRanges.get(nodes[7])).toEqual({ min: 3, max: 22 }) // array[r0]
    // c0 can exceed the string table's last index and miss the lookup.
    expect(nodeRanges.get(nodes[8])).toEqual({
      min: Number.NaN,
      max: Number.NaN,
    })
    expect(nodeRanges.get(nodes[9])).toEqual({ min: 0, max: 16 }) // (r0 - 3)^2
  })
  describe('monotonicity', () => {
    // False negative is fine (inc/dec is `false` when it should be `true`).
    // False positive is not (inc/dec is `true` when it should be `false`).
    // So make sure to check all cases that should return `false`, but we
    // can skip some `true` cases that aren't handled yet

    function flip(n: NumTagFree, inc: boolean): NumTagFree {
      return inc ? n : sumfrac(10000, n)
    }
    function getMonotonicity(node: NumTagFree): Map<string, Monotonicity> {
      return new State([node], [Number.NEGATIVE_INFINITY], candidates, 'q')
        .monotonicities
    }

    test('only on constraint nodes', () => {
      const nodes = [r0, prod(-1, r0)]
      {
        // only the first node affect monotonicity
        const m = new State(nodes, [Number.NEGATIVE_INFINITY], candidates, 'q')
          .monotonicities
        expect(m).toEqual(new Map([['c0', { inc: true, dec: false }]]))
      }
      {
        // both nodes affect monotonicity
        const m = new State(
          nodes,
          [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY],
          candidates,
          'q'
        ).monotonicities
        expect(m).toEqual(new Map([['c0', { inc: false, dec: false }]]))
      }
    })
    for (const op of [sum, min, max])
      describe(op.name, () => {
        for (const inc of [true, false])
          test(inc ? 'inc' : 'dec', () => {
            const n = op(r0, r1, r2)
            const m = getMonotonicity(flip(n, inc))
            expect(m.get('c0')).toEqual({ inc, dec: !inc })
            expect(m.get('c1')).toEqual({ inc, dec: !inc })
            expect(m.get('c2')).toEqual({ inc, dec: !inc })
          })
      })
    describe('non-zero prod', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => {
          const n0 = prod(r0, r1, r2)
          const m0 = getMonotonicity(flip(n0, inc))
          expect(m0.get('c0')).toEqual({ inc, dec: !inc })
          expect(m0.get('c1')).toEqual({ inc, dec: !inc })
          expect(m0.get('c2')).toEqual({ inc, dec: !inc })

          const n1 = prod(sum(r0, -8), r1, r2)
          const m1 = getMonotonicity(flip(n1, inc))
          expect(m1.get('c0')).toEqual({ inc, dec: !inc })
          expect(m1.get('c1')).toEqual({ inc: !inc, dec: inc })
          expect(m1.get('c2')).toEqual({ inc: !inc, dec: inc })

          const n2 = prod(sum(r0, -8), sum(r1, -12), r2)
          const m2 = getMonotonicity(flip(n2, inc))
          expect(m2.get('c0')).toEqual({ inc: !inc, dec: inc })
          expect(m2.get('c1')).toEqual({ inc: !inc, dec: inc })
          expect(m2.get('c2')).toEqual({ inc, dec: !inc })

          const n3 = prod(sum(r0, -8), sum(r1, -12), sum(r2, -9))
          const m3 = getMonotonicity(flip(n3, inc))
          expect(m3.get('c0')).toEqual({ inc, dec: !inc })
          expect(m3.get('c1')).toEqual({ inc, dec: !inc })
          expect(m3.get('c2')).toEqual({ inc, dec: !inc })
        })
    })
    describe('maybe-zero prod', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => {
          const n1 = prod(sum(r0, -7), r1, r2)
          const m1 = getMonotonicity(flip(n1, inc))
          expect(m1.get('c0')?.[inc ? 'dec' : 'inc']).toEqual(false)
          expect(m1.get('c1')?.[inc ? 'inc' : 'dec']).toEqual(false)
          expect(m1.get('c2')?.[inc ? 'inc' : 'dec']).toEqual(false)

          const n2 = prod(sum(r0, -7), sum(r1, -11), r2)
          const m2 = getMonotonicity(flip(n2, inc))
          expect(m2.get('c0')?.[inc ? 'inc' : 'dec']).toEqual(false)
          expect(m2.get('c1')?.[inc ? 'inc' : 'dec']).toEqual(false)
          expect(m2.get('c2')?.[inc ? 'dec' : 'inc']).toEqual(false)

          const n3 = prod(sum(r0, -4), r1, r2) // r0 can be neg/zero/pos
          const m3 = getMonotonicity(flip(n3, inc))
          expect(m3.get('c0')?.[inc ? 'dec' : 'inc']).toEqual(false)
          expect(m3.get('c1')).toEqual({ inc: false, dec: false })
          expect(m3.get('c2')).toEqual({ inc: false, dec: false })

          const n4 = prod(r0, r1, r2) // pos * pos * pos
          const m4 = getMonotonicity(flip(n4, inc))
          expect(m4.get('c0')).toEqual({ inc, dec: !inc })
          expect(m4.get('c1')).toEqual({ inc, dec: !inc })
          expect(m4.get('c2')).toEqual({ inc, dec: !inc })

          const n5 = prod(sum(r0, -7), r1, r2) // neg * pos * pos
          const m5 = getMonotonicity(flip(n5, inc))
          expect(m5.get('c0')).toEqual({ inc, dec: !inc })
          expect(m5.get('c1')).toEqual({ inc: !inc, dec: inc })
          expect(m5.get('c2')).toEqual({ inc: !inc, dec: inc })

          const n6 = prod(sum(r0, -7), sum(r1, -11), r2) // neg * neg * pos
          const m6 = getMonotonicity(flip(n6, inc))
          expect(m6.get('c0')).toEqual({ inc: !inc, dec: inc })
          expect(m6.get('c1')).toEqual({ inc: !inc, dec: inc })
          expect(m6.get('c2')).toEqual({ inc, dec: !inc })

          const n7 = prod(sum(r0, -7), sum(r1, -11), sum(r2, -9)) // neg * neg * neg
          const m7 = getMonotonicity(flip(n7, inc))
          expect(m7.get('c0')).toEqual({ inc, dec: !inc })
          expect(m7.get('c1')).toEqual({ inc, dec: !inc })
          expect(m7.get('c2')).toEqual({ inc, dec: !inc })
        })
    })
    // r0 < r2 < r1
    describe('match', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => {
          const n = cmpEq(r0, 3, r1, r2)
          const m = getMonotonicity(flip(n, inc))
          expect(m.get('c0')).toEqual({ inc: false, dec: false })
          expect(m.get('c1')).toEqual({ inc, dec: !inc })
          expect(m.get('c2')).toEqual({ inc, dec: !inc })
        })
    })
    describe('thres', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => {
          const n1 = cmpGE(r0, 3, r1, r2)
          const m1 = getMonotonicity(flip(n1, inc))
          expect(m1.get('c0')).toEqual({ inc, dec: !inc })
          expect(m1.get('c1')).toEqual({ inc, dec: !inc })
          expect(m1.get('c2')).toEqual({ inc, dec: !inc })

          const n2 = cmpGE(r0, 3, r2, r1)
          const m2 = getMonotonicity(flip(n2, inc))
          expect(m2.get('c0')).toEqual({ inc: !inc, dec: inc })
          expect(m2.get('c1')).toEqual({ inc, dec: !inc })
          expect(m2.get('c2')).toEqual({ inc, dec: !inc })

          const n3 = cmpGE(3, r0, r1, r2)
          const m3 = getMonotonicity(flip(n3, inc))
          expect(m3.get('c0')).toEqual({ inc: !inc, dec: inc })
          expect(m3.get('c1')).toEqual({ inc, dec: !inc })
          expect(m3.get('c2')).toEqual({ inc, dec: !inc })

          const n4 = cmpGE(3, r0, r2, r1)
          const m4 = getMonotonicity(flip(n4, inc))
          expect(m4.get('c0')).toEqual({ inc, dec: !inc })
          expect(m4.get('c1')).toEqual({ inc, dec: !inc })
          expect(m4.get('c2')).toEqual({ inc, dec: !inc })
        })
    })
    describe('sumfrac', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => {
          const npos = sumfrac(r0, r1)
          const mpos = getMonotonicity(flip(npos, inc))
          expect(mpos.get('c0')).toEqual({ inc, dec: !inc })
          expect(mpos.get('c1')).toEqual({ inc: !inc, dec: inc })

          const negx = sumfrac(sum(r0, -8), r1)
          const mnegx = getMonotonicity(flip(negx, inc))
          expect(mnegx.get('c0')).toEqual({ inc, dec: !inc })
          expect(mnegx.get('c1')).toEqual({ inc, dec: !inc })

          const negc = sumfrac(r0, sum(r1, -12))
          const mnegc = getMonotonicity(flip(negc, inc))
          expect(mnegc.get('c0')).toEqual({ inc: !inc, dec: inc })
          expect(mnegc.get('c1')).toEqual({ inc: !inc, dec: inc })

          const degen = sumfrac(r0, prod(-1, r0))
          const mdegen = getMonotonicity(flip(degen, inc))
          expect(mdegen.get('c0')).toEqual({ inc: false, dec: false })
        })
    })
    describe('lookup', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => {
          const table = { a: r1, b: r2, c: 6 }
          const n = lookup(subscript(r0, ['a', 'b', 'c']), table)
          const m = getMonotonicity(flip(n, inc))
          expect(m.get('c0')).toEqual({ inc: false, dec: false })
        })
    })
    describe('subscript', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => {
          const n0 = subscript(r0, [33, 44, 1, 2, 3, 4, 5, 6])
          const m0 = getMonotonicity(flip(n0, inc))
          expect(m0.get('c0')).toEqual({ inc, dec: !inc })

          const n1 = subscript(r0, [33, 44, 4, 3, 2, 1, 0, -1])
          const m1 = getMonotonicity(flip(n1, inc))
          expect(m1.get('c0')).toEqual({ inc: !inc, dec: inc })

          const n2 = subscript(r0, [33, 44, 4, 3, 5])
          const m2 = getMonotonicity(flip(n2, inc))
          expect(m2.get('c0')).toEqual({ inc: false, dec: false })
        })
    })
    describe('custom', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => {
          const pos = custom('sqrt', r0)
          const mpos = getMonotonicity(flip(pos, inc))
          expect(mpos.get('c0')).toEqual({ inc, dec: !inc })

          const neg = custom('sqrt', sum(r0, -8))
          const mneg = getMonotonicity(flip(neg, inc))
          expect(mneg.get('c0')).toEqual({ inc: !inc, dec: inc })

          const zero = custom('sqrt', sum(r0, -4))
          const mzero = getMonotonicity(flip(zero, inc))
          expect(mzero.get('c0')).toEqual({ inc: false, dec: false })
        })
    })
  })
})
