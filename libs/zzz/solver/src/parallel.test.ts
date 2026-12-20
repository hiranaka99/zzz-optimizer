import { Solver } from '@genshin-optimizer/game-opt/solver'
import { cmpGE, min, prod, read, sum } from '@genshin-optimizer/pando/engine'
import { afterEach, expect, test, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'

afterEach(() => vi.unstubAllGlobals())

test.each([1, 4])(
  'back-to-back specialized searches reset the cutoff and preserve ties with %i workers',
  async (numWorkers) => {
    vi.stubGlobal('Worker', SolverWorker)
    const candidates = Array.from({ length: 6 }, () =>
      Array.from({ length: 10 }, (_, i) => ({ id: 100 - i, stat: i }))
    )
    const slots = candidates.map((slot) => slot.map((c) => c.id).reverse())
    const stat = read({ q: 'stat' }, 'sum')
    for (const cap of [54, 2]) {
      const solver = new Solver({
        nodes: [cmpGE(read({ q: 'bonus' }, 'sum'), 1, min(cap, stat), 0)],
        minimum: [1],
        candidates: [
          [
            { id: 80, bonus: 1 },
            { id: 10, bonus: 0 },
          ],
          ...candidates,
        ],
        filter: [
          [[80], ...slots],
          [[10], ...slots],
        ],
        groupReadKeys: ['bonus'],
        topN: 2,
        numWorkers,
        setProgress: () => {},
      })
      await expect(solver.results).resolves.toEqual(
        cap === 54
          ? [
              { ids: [80, 91, 91, 91, 91, 91, 91], value: 54 },
              { ids: [80, 92, 91, 91, 91, 91, 91], value: 53 },
            ]
          : [
              { ids: [80, 100, 100, 100, 100, 100, 98], value: 2 },
              { ids: [80, 100, 100, 100, 100, 100, 97], value: 2 },
            ]
      )
      expect(solver.progress.remaining).toBe(0)
      expect(solver.progress.computed + solver.progress.skipped).toBe(2_000_000)
    }
  }
)

test.each([1, 8])(
  'equal singleton groups keep the earliest candidate with %i workers',
  async (numWorkers) => {
    vi.stubGlobal('Worker', SolverWorker)
    const slot = Array.from({ length: 8 }, (_, id) => ({ id, score: 7 }))
    const solver = new Solver({
      nodes: [read({ q: 'score' }, 'sum')],
      minimum: [7],
      candidates: [slot],
      filter: slot.map(({ id }) => [[id]]).reverse(),
      topN: 1,
      numWorkers,
      setProgress: () => {},
    })
    expect(await solver.results).toEqual([{ ids: [0], value: 7 }])
  }
)

test.each([false, true])(
  'a capped objective keeps earlier ties through pruning and local cutoffs (grouped %s)',
  async (grouped) => {
    vi.stubGlobal('Worker', SolverWorker)
    const solver = new Solver({
      nodes: [min(5, read({ q: 'stat' }, 'sum'))],
      minimum: [0],
      candidates: [
        [5, 6, 8, 0].map((stat, i) => ({ id: 9 - i, stat })),
        [{ id: 3 }, { id: 1 }],
      ],
      filter: grouped
        ? [
            [
              [6, 7, 8, 9],
              [1, 3],
            ],
          ]
        : undefined,
      topN: 2,
      numWorkers: 1,
      setProgress: () => {},
    })
    expect(await solver.results).toEqual([
      { ids: [9, 3], value: 5 },
      { ids: [9, 1], value: 5 },
    ])
  }
)

test.each([1, 8])(
  'equal peaks within a split group and unrestricted search keep the same top three with %i workers',
  async (numWorkers) => {
    vi.stubGlobal('Worker', SolverWorker)
    const candidates = Array.from({ length: 6 }, () =>
      Array.from({ length: 16 }, (_, id) => ({ id, stat: id }))
    )
    const group = candidates.map((slot) => slot.map(({ id }) => id).reverse())
    const stat = read({ q: 'stat' }, 'sum')
    for (const filter of [undefined, [group]]) {
      const solver = new Solver({
        nodes: [prod(stat, sum(84, prod(-1, stat)))],
        minimum: [Number.NEGATIVE_INFINITY],
        candidates,
        filter,
        topN: 3,
        numWorkers,
        setProgress: () => {},
      })
      // The score peaks at 42. The first possible fourth digit is 12
      // because the last two slots can contribute at most 30.
      expect(await solver.results).toEqual([
        { ids: [0, 0, 0, 12, 15, 15], value: 1764 },
        { ids: [0, 0, 0, 13, 14, 15], value: 1764 },
        { ids: [0, 0, 0, 13, 15, 14], value: 1764 },
      ])
    }
  },
  30000
)

test('group preparation preserves the rounding of nested multipliers', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const score = prod(0.1, prod(0.2, prod(0.3, read({ q: 'stat' }, 'sum'))))
  const solver = new Solver({
    nodes: [score],
    minimum: [Number.NEGATIVE_INFINITY],
    candidates: [
      [
        { id: 1, stat: 1 },
        { id: 2, stat: 0 },
      ],
    ],
    filter: [[[1, 2]]],
    topN: 2,
    numWorkers: 1,
    setProgress: () => {},
  })
  expect(await solver.results).toEqual([
    { ids: [1], value: 0.006 },
    { ids: [2], value: 0 },
  ])
})

// One large group exercises work sharing across real worker threads. A small
// fixture that fits in one subwork can silently use just one worker.
test.each([1, 8])(
  'a skewed search with %i workers preserves the best builds and accounts for every combination',
  async (numWorkers) => {
    vi.stubGlobal('Worker', SolverWorker)
    const candidates = Array.from({ length: 6 }, (_, slot) =>
      Array.from({ length: 16 }, (_, id) => ({
        id,
        stat: id,
        rank: id * 16 ** (5 - slot),
      }))
    )
    const stat = read({ q: 'stat' }, 'sum')
    const rank = read({ q: 'rank' }, 'sum')
    // The objective peaks at 42. A six-digit hexadecimal tie breaker ranks
    // builds lexicographically without outweighing one point of the objective.
    const score = sum(prod(stat, sum(84, prod(-1, stat)), 16 ** 6), rank)
    const solver = new Solver({
      nodes: [score, stat, prod(-1, stat)],
      minimum: [Number.NEGATIVE_INFINITY, 40, -45],
      candidates,
      filter: [candidates.map((slot) => slot.map((item) => item.id))],
      topN: 5,
      numWorkers,
      setProgress: () => {},
    })
    const peak = 42 ** 2 * 16 ** 6
    expect(await solver.results).toEqual([
      { ids: [15, 15, 12, 0, 0, 0], value: peak + 0xffc000 },
      { ids: [15, 15, 11, 1, 0, 0], value: peak + 0xffb100 },
      { ids: [15, 15, 11, 0, 1, 0], value: peak + 0xffb010 },
      { ids: [15, 15, 11, 0, 0, 1], value: peak + 0xffb001 },
      { ids: [15, 15, 10, 2, 0, 0], value: peak + 0xffa200 },
    ])
    const { computed, skipped, remaining, total } = solver.progress
    expect(total).toBe(16 ** 6)
    expect(computed + skipped).toBe(total)
    expect(remaining).toBe(0)
  },
  30000
)
