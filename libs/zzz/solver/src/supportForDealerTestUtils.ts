import type { ICachedDisc, ICachedWengine } from '@genshin-optimizer/zzz/db'
import { maxedDevWengine } from '@genshin-optimizer/zzz/db/devData'
import {
  type Calculator,
  conditionalEntries,
  enemy,
  loadFormulaSheets,
  ownBuff,
  Read,
  type Tag,
  teamData,
  toTag,
  withPreset,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import type { BuildSolverArgs } from './index'
import { smallInventory } from './smallInventoryTestUtils'
import { wornBy } from './solverTestUtils'

// Soukaku's gear, scored by the hit of a teammate. Her initial ATK adds to the
// ATK of the squad up to a cap, and so does a set to its DMG.
export const support = 'Soukaku'
const dealer = 'Ellen'
export const engine = { ...maxedDevWengine('BashfulDemon'), id: 'engine' }
/** One that doesn't change what the squad deals as much */
export const otherEngine = { ...maxedDevWengine('WeepingCradle'), id: 'other' }
const dealerEngine = { ...maxedDevWengine('DeepSeaVisitor'), id: 'dealer' }
// The initial ATK from which on her buff no longer grows, see
// libs/zzz/docs/recommended-targets.md
export const atkCap = 2500

/** Call it before anything else here. */
export const loadSquadSheets = () =>
  loadFormulaSheets(
    [support, dealer],
    [engine.key, otherEngine.key, dealerEngine.key]
  )

export const { discsBySlot, allBuilds } = smallInventory({
  dmg: 'ice_dmg_',
  set: 'AstralVoice',
})

/**
 * The squad with these discs on Soukaku.
 * @param on Whether the conditionals of her buffs are on
 */
export const squad = (
  discs: ICachedDisc[],
  {
    on = true,
    wengine = engine,
  }: { on?: boolean; wengine?: ICachedWengine } = {}
) =>
  zzzCalculatorWithEntries([
    ...teamData([dealer, support]),
    ...wornBy(dealer, dealerEngine, allBuilds[0]),
    ...wornBy(support, wengine, discs),
    ownBuff.common.critMode.add('avg'),
    ...(on
      ? withPreset(
          'preset0',
          conditionalEntries('Soukaku', support, null)('flyTheFlag', 1),
          conditionalEntries('AstralVoice', support, null)('astral', 3),
          conditionalEntries(
            'BashfulDemon',
            support,
            null
          )('launch_ex_attack', 4)
        )
      : []),
    enemy.common.def.add(953),
    enemy.common.unstun_.add(1),
  ]).withTag({ src: support, dst: support, preset: 'preset0' })

export const hit = (name: string): Tag => ({
  ...toTag({ sheet: dealer, name, dim: 'standardDmg' })!,
  // Otherwise the solver takes the Agent whose gear changes.
  src: dealer,
  dst: dealer,
})
export const severalHits: BuildSolverArgs['target'] = [
  { tag: hit('BasicAttackFlashFreezeTrimming_2'), multiplier: 3 },
  { tag: hit('BasicAttackFlashFreezeTrimming_0'), multiplier: 2 },
]

/** What the target comes to, as the sheets show it. */
export const targetTotal = (
  calc: Calculator,
  target: BuildSolverArgs['target']
) =>
  target.reduce(
    (sum, { tag, multiplier }) =>
      sum + multiplier * calc.compute(new Read(tag, undefined)).val,
    0
  )

/** A search of every possible build. */
export const searchArgs = (): Omit<BuildSolverArgs, 'numOfBuilds'> => ({
  characterKey: support,
  calc: squad([]),
  target: severalHits,
  statFilters: [],
  setFilter2: [],
  setFilter4: [],
  allowRainbow: true,
  wengines: [engine],
  discsBySlot,
  numWorkers: 2,
})
