import { objMap } from '@genshin-optimizer/common/util'
import type { Progress } from '@genshin-optimizer/game-opt/solver'
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import { inventory } from '../benchmarkInventory'
import { benchmarkSearches } from '../benchmarkSearches'
import {
  type BuildSolver,
  type BuildSolverArgs,
  createBuildSolver,
} from './index'

describe.runIf(process.env['ZZZ_WASM'] === '1')(
  'Rust WASM and TypeScript on seeded inventories',
  () => {
    let searches: Awaited<ReturnType<typeof benchmarkSearches>>
    const ts = createBuildSolver()
    let rust: BuildSolver
    beforeAll(async () => {
      const { rustWasm } = await import('@genshin-optimizer/zzz/solver/wasm')
      vi.stubGlobal('Worker', SolverWorker)
      rust = createBuildSolver({ experimentalBackend: rustWasm })
      searches = await benchmarkSearches()
    })
    afterAll(() => {
      ts.cancel()
      rust?.cancel()
      vi.unstubAllGlobals()
    })

    test('an unsafe total can prune to a small unrestricted Search', async () => {
      const fixture = searches['1 hit']
      const query = {
        ...fixture,
        hitFrames: fixture.target,
        allowRainbow: true,
        discsBySlot: objMap(inventory(100), ([disc], slot) =>
          Array.from({ length: 320 }, (_, i) => ({
            ...disc,
            id: `${slot}-${i}`,
          }))
        ),
        wengines: Array.from({ length: 9 }, (_, i) => ({
          ...fixture.wengines[0],
          id: `engine-${i}`,
        })),
        numWorkers: 1,
        numOfBuilds: 5,
      }
      const oracle = await run(ts, query)
      expect(oracle.total).toBe(9 * 320 ** 6)
      expect(await run(rust, query)).toStrictEqual(oracle)
    })

    test.each([
      '1 hit',
      '3 hits',
      '3 hits, mixed',
      '5 hits',
      'limits',
      'engines, rainbow',
      'support, 3 hits, second stat',
    ])(
      '%s ranks identically with one and eight workers',
      async (name) => {
        const fixture = searches[name]
        const query = {
          ...fixture,
          hitFrames: fixture.target,
          discsBySlot: inventory(300),
          numOfBuilds: 5,
          numWorkers: 1,
        }
        const oracle = await run(ts, query)
        expect(await run(rust, query)).toStrictEqual(oracle)
        const parallel = { ...query, numWorkers: 8 }
        expect(await run(ts, parallel)).toStrictEqual(oracle)
        expect(await run(rust, parallel)).toStrictEqual(oracle)
        if (name === 'engines, rainbow') {
          const [a, b] = oracle.builds
          expect(b.value).toBe(a.value)
          expect(b.discIds).toStrictEqual(a.discIds)
          expect([a.wengineId, b.wengineId]).toEqual(['engine', 'copy'])
        }
        if (name === 'limits')
          expect(oracle.limits?.map(({ index }) => index)).toEqual([0, 1])
      },
      60000
    )
  }
)

async function run(solver: BuildSolver, query: BuildSolverArgs) {
  let final: Progress | undefined
  const builds = await solver.findBuilds(query, (p) => {
    final = p
  })
  expect(builds).toHaveLength(query.numOfBuilds)
  for (const build of builds) {
    expect(build.hitValues).toHaveLength(query.target.length)
    if (query.secondStat) expect(build.secondValue).toBeTypeOf('number')
  }
  expect(final!.remaining).toBe(0)
  expect(final!.computed + final!.skipped).toBe(final!.total)
  const limits = query.statFilters.length
    ? await solver.checkLimits(query)
    : undefined
  return { builds, total: final!.total, limits }
}
