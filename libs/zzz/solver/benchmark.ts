import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { objKeyMap } from '@genshin-optimizer/common/util'
import { buildCount, Solver } from '@genshin-optimizer/game-opt/solver'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import {
  maxedDevWengine,
  randomDevDisc,
} from '@genshin-optimizer/zzz/db/devData'
import { zzzCalculatorWithValues } from '@genshin-optimizer/zzz/formula'
import {
  type CreateSolverConfigArgs,
  createOptimizeConfig,
  createSolverConfig,
} from './src/config'
import { rainbowFilter } from './src/filters'

// Measure synchronous setup only. No worker startup, cloning or computation.
globalThis.Worker = class {
  postMessage() {}
  terminate() {}
} as unknown as typeof Worker

function inventory(size: number) {
  const slots = objKeyMap(allDiscSlotKeys, (): ICachedDisc[] => [])
  const random = Math.random
  let seed = 42
  try {
    Math.random = () =>
      (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32
    for (let i = 0; i < size; i++) {
      const disc = randomDevDisc()
      slots[disc.slotKey].push({ ...disc, id: `disc_${i}` })
    }
  } finally {
    Math.random = random
  }
  return slots
}

function median(samples: number[]) {
  return samples.sort((a, b) => a - b)[3].toFixed(3)
}

function benchmark(size: number) {
  const choices = {
    discsBySlot: inventory(size),
    wengines: [{ ...maxedDevWengine('DemaraBatteryMarkII'), id: 'engine' }],
    setFilter2: [],
    setFilter4: [],
  }
  const args: CreateSolverConfigArgs = {
    ...choices,
    characterKey: 'Anby',
    calc: zzzCalculatorWithValues([]),
    frames: [
      {
        tag: { et: 'own', sheet: 'dyn', qt: 'initial', q: 'atk' },
        multiplier: 1,
      },
      {
        tag: { et: 'own', sheet: 'dyn', qt: 'initial', q: 'crit_' },
        multiplier: 100,
      },
    ],
    statFilters: [],
    numWorkers: 1,
    numOfBuilds: 5,
    setProgress: () => {},
  }
  const cfg = createSolverConfig(args)
  const groupedConfig = createOptimizeConfig({ ...args, allowRainbow: false })!

  const grouped = []
  for (let run = -2; run < 7; run++) {
    const start = performance.now()
    const filter = rainbowFilter(choices)!
    const prepared = performance.now()
    const solver = new Solver({ ...groupedConfig, filter })
    const end = performance.now()
    if (run >= 0)
      grouped.push({
        prepare: prepared - start,
        coordinator: end - prepared,
        total: end - start,
      })

    // Compare every allocation across revisions outside the timed section.
    if (run === 6) {
      const hash = createHash('sha256')
      const slots = cfg.candidates.map((slot) => slot.map((c) => c.id))
      let total = 0
      for (const group of filter) {
        // The corrected baseline still supplies one flat set per allocation.
        const ids =
          group instanceof Set
            ? slots.map((slot) => slot.filter((id) => group.has(id)))
            : group
        const count = buildCount(ids)
        assert(count > 0)
        total += count
        hash.update(JSON.stringify([ids, count]))
      }
      assert.equal(solver.progress.total, total)
      console.log({
        size,
        groups: filter.length,
        total,
        sha256: hash.digest('hex'),
      })
    }
  }

  const unrestricted = []
  for (let run = -2; run < 7; run++) {
    const start = performance.now()
    const solver = new Solver(cfg)
    const end = performance.now()
    assert.equal(solver.progress.total, buildCount(cfg.candidates))
    if (run >= 0) unrestricted.push(end - start)
  }
  return {
    discs: size,
    prepareMs: median(grouped.map((s) => s.prepare)),
    coordinatorMs: median(grouped.map((s) => s.coordinator)),
    groupedMs: median(grouped.map((s) => s.total)),
    unrestrictedMs: median(unrestricted),
  }
}

console.log(process.version, process.platform, process.arch)
console.table([500, 1000, 2000].map(benchmark))
