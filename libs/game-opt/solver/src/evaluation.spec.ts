import {
  addCustomOperation,
  computeCndRanges,
  custom,
  max,
  min,
  prepareGroupedGraph,
  prod,
  read,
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
