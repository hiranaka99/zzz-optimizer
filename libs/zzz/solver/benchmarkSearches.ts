import { strict as assert } from 'node:assert'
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
import { inventory } from './benchmarkInventory'
import type { BuildSolverArgs } from './src/index'

const key = 'Ellen'
// Her gear changes for the hits of the other one.
const support = 'Soukaku'
function hit(name: string, dim = 'standardDmg') {
  const ref = validateFormulaRef({ sheet: key, name, dim })
  assert(ref, `Unknown hit ${name}`)
  return toTag(ref)!
}
// The production browser profiler persists the same five rows through TeamDataManager.
export const fiveHits = [
  {
    ref: {
      sheet: key,
      name: 'BasicAttackFlashFreezeTrimming_2',
      dim: 'standardDmg',
    },
    count: 12,
  },
  {
    ref: { sheet: key, name: 'EXSpecialAttackSharknami_0', dim: 'standardDmg' },
    count: 4,
  },
  {
    ref: { sheet: key, name: 'UltimateEndlessWinter_0', dim: 'standardDmg' },
    count: 1,
  },
  { ref: { sheet: key, name: 'anomalyDmgInst', dim: 'anomalyDmg' }, count: 3 },
  {
    ref: { sheet: key, name: 'disorderDmgInst_ice', dim: 'anomalyDmg' },
    count: 1.5,
  },
]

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
  '5 hits': fiveHits.map(({ ref, count }) => ({
    tag: hit(ref.name, ref.dim),
    multiplier: count,
  })),
}

type Search = Pick<
  BuildSolverArgs,
  'characterKey' | 'calc' | 'wengines' | 'target' | 'secondStat'
>

export async function benchmarkSearches() {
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

  const base = {
    statFilters: [],
    setFilter2: [],
    setFilter4: [],
    allowRainbow: false,
  }
  type Fixture = Omit<
    BuildSolverArgs,
    'numWorkers' | 'numOfBuilds' | 'discsBySlot'
  >
  const fixtures: Record<string, Fixture> = objMap(searches, (search) => ({
    ...base,
    ...search,
  }))
  const tag = { q: 'crit_', qt: 'final' } as const
  fixtures['limits'] = {
    ...fixtures['3 hits, mixed'],
    statFilters: [
      { tag, value: 40, isMax: false, disabled: false },
      { tag, value: 85, isMax: true, disabled: false },
      { tag, value: 0, isMax: true, disabled: true },
    ],
  }
  fixtures['engines, rainbow'] = {
    ...fixtures['1 hit'],
    setFilter4: ['BranchBladeSong'],
    allowRainbow: true,
    wengines: [
      engine,
      { ...engine, level: engine.level - 1, id: 'lower' },
      { ...engine, id: 'copy' },
    ],
  }
  return fixtures
}
