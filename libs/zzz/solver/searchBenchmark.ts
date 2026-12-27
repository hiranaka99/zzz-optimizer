import { strict as assert } from 'node:assert'
import { availableParallelism } from 'node:os'
import { pathToFileURL } from 'node:url'
import { SolverWorker } from '../../../tools/testing/SolverWorker'
import { inventory } from './benchmarkInventory'
import { benchmarkSearches } from './benchmarkSearches'
import { type BuildSolver, createBuildSolver } from './src/index'
import typescript from './src/typescript.mjs'

// The bundle is elsewhere, so resolve the selected coordinator from the repo.
globalThis.Worker = class extends SolverWorker {
  constructor(url: URL) {
    const entry = ['coordinator.ts', 'wasm/coordinator.mts'].find((path) =>
      url.pathname.endsWith(`/${path.split('/').at(-1)}`)
    )
    assert(entry, `Unknown coordinator: ${url.href}`)
    super(pathToFileURL(`libs/zzz/solver/src/${entry}`))
  }
} as unknown as typeof Worker

async function main() {
  const searches = await benchmarkSearches()
  const numWorkers = Math.min(8, availableParallelism())
  const solvers = new Map<string, BuildSolver>()
  const mode = process.env['ZZZ_WASM']
  if (mode === '0' || mode === '1')
    solvers.set(
      'TypeScript',
      createBuildSolver({ experimentalBackend: typescript })
    )
  if (mode !== '0') solvers.set('Rust WASM', createBuildSolver())

  async function search(solver: BuildSolver, size: number, name: string) {
    let computed = 0
    let ready: number | undefined
    const start = performance.now()
    const builds = await solver.findBuilds(
      {
        ...searches[name],
        discsBySlot: inventories[size],
        numWorkers,
        numOfBuilds: 5,
      },
      (progress) => {
        ready ??= performance.now() - start
        computed = progress.computed
      }
    )
    const ms = performance.now() - start
    assert(
      builds.length && ready !== undefined,
      `No builds or progress: ${name}`
    )
    return { ms, ready, computed, builds }
  }

  const sizes = (process.argv[3] ?? '500,1000,2000').split(',').map(Number)
  const inventories = Object.fromEntries(
    [500, ...sizes].map((size) => [size, inventory(size)])
  )
  const runs = Number(process.argv[2] ?? 2)
  const only = process.argv[4]
  const names = Object.keys(searches).filter(
    (name) => !only || name.includes(only)
  )
  assert(names.length, 'No matching target')
  console.log(process.version, process.platform, `${numWorkers} workers`)
  try {
    for (const name of names)
      for (const solver of solvers.values()) await search(solver, 500, name)
    for (const discs of sizes) {
      const results = names.map((target) => ({
        target,
        samples: new Map<string, Awaited<ReturnType<typeof search>>>(),
      }))
      // Take turns and check every ranked build before reporting the fastest runs.
      for (let run = 0; run < runs; run++)
        for (const { target, samples } of results)
          for (const [backend, solver] of solvers) {
            const result = await search(solver, discs, target)
            const oracle = samples.get('TypeScript')
            if (oracle) assert.deepEqual(result.builds, oracle.builds, target)
            if (
              result.ms < (samples.get(backend)?.ms ?? Number.POSITIVE_INFINITY)
            )
              samples.set(backend, result)
          }
      console.table(
        results.flatMap(({ target, samples }) =>
          [...samples].map(([backend, sample]) => {
            const {
              ms,
              ready,
              computed,
              builds: [best],
            } = sample
            return {
              discs,
              target,
              backend,
              readyMs: Math.round(ready),
              totalMs: Math.round(ms),
              computed,
              best: best.value,
              second: best.secondValue,
            }
          })
        )
      )
    }
  } finally {
    for (const solver of solvers.values()) solver.cancel()
  }
}

void main()
