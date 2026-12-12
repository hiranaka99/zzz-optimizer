import { prod, read } from '@genshin-optimizer/pando/engine'
import { buildCount } from './common.js'
import { splitSubwork } from './split.js'
import { Worker } from './worker.js'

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
  const random = vi.spyOn(Math, 'random').mockReturnValue(0.5)
  try {
    const chunks = splitSubwork(work, worker)
    if (!Array.isArray(chunks)) throw new Error('expected multiple chunks')
    const ids = chunks.flatMap((chunk) => chunk.candidates[0].map((c) => c.id))
    // The full percentage range plus half the flat range beats flat alone.
    expect(ids.at(-1)).toBe(0)
    expect(ids).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0])
    expect(chunks.reduce((sum, chunk) => sum + chunk.count, 0)).toBe(work.count)
  } finally {
    random.mockRestore()
  }
})
