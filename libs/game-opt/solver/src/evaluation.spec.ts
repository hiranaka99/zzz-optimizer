import {
  addCustomOperation,
  custom,
  prod,
  read,
} from '@genshin-optimizer/pando/engine'
import { buildCount } from './common.js'
import { Worker, type WorkerConfig } from './worker.js'

function search(config: WorkerConfig) {
  const worker = new Worker(config)
  const ids = config.candidates.map((slot) => slot.map((c) => c.id))
  worker.add([{ ids, count: buildCount(ids) }])
  while (worker.hasWork()) worker.compute()
  return worker
}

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
