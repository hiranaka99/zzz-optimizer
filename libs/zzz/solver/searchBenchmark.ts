import { strict as assert } from 'node:assert'
import { availableParallelism } from 'node:os'
import { pathToFileURL } from 'node:url'
import { objKeyMap } from '@genshin-optimizer/common/util'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import {
  type ICachedDisc,
  initialCharacterData,
} from '@genshin-optimizer/zzz/db'
import {
  maxedDevWengine,
  randomDevDisc,
} from '@genshin-optimizer/zzz/db/devData'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  discsToTagMapNodeEntries,
  enemy,
  loadFormulaSheets,
  ownBuff,
  teamData,
  toTag,
  validateFormulaRef,
  wengineTagMapNodeEntries,
  withMember,
  withPreset,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { SolverWorker } from '../../../tools/testing/SolverWorker'
import { type BuildSolverArgs, createBuildSolver } from './src/index'

// Run whole searches with the real coordinator and workers, in Node threads.
// The bundle is elsewhere, so name the entry from the repository root.
const coordinator = pathToFileURL('libs/zzz/solver/src/coordinator.ts')
globalThis.Worker = class extends SolverWorker {
  constructor() {
    super(coordinator)
  }
} as unknown as typeof Worker

const key = 'Ellen'
function hit(name: string, dim = 'standardDmg') {
  const ref = validateFormulaRef({ sheet: key, name, dim })
  assert(ref, `Unknown hit ${name}`)
  return toTag(ref)!
}
const targets: Record<string, BuildSolverArgs['target']> = {
  '1 hit': [{ tag: hit('BasicAttackFlashFreezeTrimming_2'), multiplier: 1 }],
  '3 hits': [
    { tag: hit('BasicAttackFlashFreezeTrimming_2'), multiplier: 12 },
    { tag: hit('EXSpecialAttackSharknami_0'), multiplier: 4 },
    { tag: hit('UltimateEndlessWinter_0'), multiplier: 1 },
  ],
  // In and out of the Stun window, as for hits with different Stunned states
  '3 hits, mixed': [
    { tag: hit('BasicAttackFlashFreezeTrimming_2'), multiplier: 12 },
    {
      tag: hit('EXSpecialAttackSharknami_0'),
      multiplier: 4,
      preset: 'preset1',
    },
    { tag: hit('UltimateEndlessWinter_0'), multiplier: 1 },
  ],
  '5 hits': [
    { tag: hit('BasicAttackFlashFreezeTrimming_2'), multiplier: 12 },
    { tag: hit('EXSpecialAttackSharknami_0'), multiplier: 4 },
    { tag: hit('UltimateEndlessWinter_0'), multiplier: 1 },
    { tag: hit('anomalyDmgInst', 'anomalyDmg'), multiplier: 3 },
    { tag: hit('disorderDmgInst_ice', 'anomalyDmg'), multiplier: 1.5 },
  ],
}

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

async function main() {
  const engine = { ...maxedDevWengine('DeepSeaVisitor'), id: 'engine' }
  await loadFormulaSheets([key], [engine.key])
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core: 6,
      }),
      ...wengineTagMapNodeEntries(engine),
      // Links the discs' stats to the sheets, also without any equipped.
      ...discsToTagMapNodeEntries([])
    ),
    ownBuff.common.critMode.add('avg'),
    ...withPreset(
      'preset0',
      conditionalEntries('enemy', key, null)('isStunned', 1)
    ),
    enemy.common.def.add(953),
    enemy.common.stun_.add(1.5),
    enemy.common.unstun_.add(1),
  ]).withTag({ src: key, dst: key })

  const numWorkers = Math.min(8, availableParallelism())
  const solver = createBuildSolver()
  async function search(size: number, name: string) {
    let computed = 0
    const start = performance.now()
    const [best] = await solver.findBuilds(
      {
        characterKey: key,
        calc,
        target: targets[name],
        statFilters: [],
        setFilter2: [],
        setFilter4: [],
        allowRainbow: false,
        wengines: [engine],
        discsBySlot: inventories[size],
        numWorkers,
        numOfBuilds: 5,
      },
      (progress) => {
        computed = progress.computed
      }
    )
    return { ms: performance.now() - start, computed, best: best.value }
  }

  const sizes = (process.argv[3] ?? '500,1000,2000').split(',').map(Number)
  const inventories = Object.fromEntries(
    [500, ...sizes].map((size) => [size, inventory(size)])
  )
  const runs = Number(process.argv[2] ?? 2)

  console.log(process.version, process.platform, `${numWorkers} workers`)
  // Start the workers and warm up their code.
  for (const name of Object.keys(targets)) await search(500, name)
  for (const discs of sizes) {
    const results = new Map<string, Awaited<ReturnType<typeof search>>[]>()
    // Take turns, so that other work on the computer affects all targets alike.
    for (let run = 0; run < runs; run++)
      for (const name of Object.keys(targets))
        results.set(name, [
          ...(results.get(name) ?? []),
          await search(discs, name),
        ])
    const rows = [...results].map(([target, samples]) => {
      assert(samples.every(({ best }) => best === samples[0].best))
      // Other work on the computer can only slow a search down.
      const fastest = samples.reduce((a, b) => (b.ms < a.ms ? b : a))
      return {
        discs,
        target,
        seconds: (fastest.ms / 1000).toFixed(2),
        computed: fastest.computed,
        best: fastest.best.toPrecision(8),
      }
    })
    console.table(rows)
  }
  solver.cancel()
}

void main()
