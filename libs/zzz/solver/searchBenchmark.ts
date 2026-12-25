import { strict as assert } from 'node:assert'
import { availableParallelism } from 'node:os'
import { pathToFileURL } from 'node:url'
import { objMap } from '@genshin-optimizer/common/util'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import { maxedDevWengine } from '@genshin-optimizer/zzz/db/devData'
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
import { inventory } from './benchmarkInventory'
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
// Her gear changes for the hits of the other one.
const support = 'Soukaku'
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

type Search = Pick<
  BuildSolverArgs,
  'characterKey' | 'calc' | 'wengines' | 'target' | 'secondStat'
>

async function main() {
  const engine = { ...maxedDevWengine('DeepSeaVisitor'), id: 'engine' }
  const supportEngine = { ...maxedDevWengine('BashfulDemon'), id: 'engine' }
  await loadFormulaSheets([key, support], [engine.key, supportEngine.key])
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
  const maxed = (key: CharacterKey) =>
    charTagMapNodeEntries({
      ...initialCharacterData(key),
      level: 60,
      promotion: 5,
      core: 6,
    })
  const squad = zzzCalculatorWithEntries([
    ...teamData([key, support]),
    ...withMember(
      key,
      ...maxed(key),
      ...wengineTagMapNodeEntries(engine),
      // Any six discs will do, as they stay on.
      ...discsToTagMapNodeEntries(
        Object.values(inventory(100)).map(([disc]) => disc)
      )
    ),
    ...withMember(
      support,
      ...maxed(support),
      ...wengineTagMapNodeEntries(supportEngine),
      ...discsToTagMapNodeEntries([])
    ),
    ownBuff.common.critMode.add('avg'),
    ...withPreset(
      'preset0',
      conditionalEntries('enemy', key, null)('isStunned', 1),
      conditionalEntries('Soukaku', support, null)('flyTheFlag', 1),
      conditionalEntries('BashfulDemon', support, null)('launch_ex_attack', 4),
      conditionalEntries('AstralVoice', support, null)('astral', 3),
      conditionalEntries(
        'MoonlightLullaby',
        support,
        null
      )('exSpecial_ult_used', 1),
      conditionalEntries('SwingJazz', support, null)('chain_or_ult', 1)
    ),
    enemy.common.def.add(953),
    enemy.common.stun_.add(1.5),
    enemy.common.unstun_.add(1),
  ]).withTag({ src: support, dst: support })
  const enerRegen = { q: 'enerRegen', qt: 'final' } as const
  const forDealer = (name: string, secondStat?: typeof enerRegen): Search => ({
    characterKey: support,
    calc: squad,
    wengines: [supportEngine],
    target: targets[name].map(({ tag, ...frame }) => ({
      ...frame,
      // Otherwise the solver takes the Agent whose gear changes.
      tag: { ...tag, src: key, dst: key },
    })),
    secondStat,
  })
  const searches: Record<string, Search> = {
    ...objMap(targets, (target) => ({
      characterKey: key,
      calc,
      wengines: [engine],
      target,
    })),
    ...Object.fromEntries(
      ['1 hit', '3 hits'].flatMap((name) => [
        [`support, ${name}`, forDealer(name)],
        [`support, ${name}, second stat`, forDealer(name, enerRegen)],
      ])
    ),
  }

  const numWorkers = Math.min(8, availableParallelism())
  const solver = createBuildSolver()
  async function search(size: number, name: string) {
    let computed = 0
    const start = performance.now()
    const [best] = await solver.findBuilds(
      {
        ...searches[name],
        statFilters: [],
        setFilter2: [],
        setFilter4: [],
        allowRainbow: false,
        discsBySlot: inventories[size],
        numWorkers,
        numOfBuilds: 5,
      },
      (progress) => {
        computed = progress.computed
      }
    )
    return {
      ms: performance.now() - start,
      computed,
      best: best.value,
      second: best.secondValue,
    }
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

  console.log(process.version, process.platform, `${numWorkers} workers`)
  // Start the workers and warm up their code.
  for (const name of names) await search(500, name)
  for (const discs of sizes) {
    const results = new Map<string, Awaited<ReturnType<typeof search>>[]>()
    // Take turns, so that other work on the computer affects all targets alike.
    for (let run = 0; run < runs; run++)
      for (const name of names)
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
        ...(fastest.second !== undefined && {
          second: fastest.second.toPrecision(5),
        }),
      }
    })
    console.table(rows)
  }
  solver.cancel()
}

void main()
