import type { Progress } from '@genshin-optimizer/game-opt/solver'
import { expect } from 'vitest'
import { type BuildSolverArgs, createBuildSolver } from './index'

export async function expectWasmParity(query: BuildSolverArgs) {
  const { rustWasm } = await import('@genshin-optimizer/zzz/solver/wasm')
  const ts = createBuildSolver()
  const rust = createBuildSolver({ experimentalBackend: rustWasm })
  try {
    let reference: Progress | undefined
    let final: Progress | undefined
    const expected = await ts.findBuilds(query, (p) => {
      reference = p
    })
    const actual = await rust.findBuilds(query, (p) => {
      final = p
    })
    expect(expected.length).toBeGreaterThan(0)
    expect(actual).toStrictEqual(expected)
    expect(final!.total).toBe(reference!.total)
    expect(final!.remaining).toBe(0)
    expect(final!.computed + final!.skipped).toBe(final!.total)
    if (query.statFilters.length)
      expect(await rust.checkLimits(query)).toStrictEqual(
        await ts.checkLimits(query)
      )
  } finally {
    rust.cancel()
    ts.cancel()
  }
}
