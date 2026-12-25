import { allDiscSlotKeys, type DiscSetKey } from '@genshin-optimizer/zzz/consts'
import {
  type ICachedDisc,
  initialCharacterData,
} from '@genshin-optimizer/zzz/db'
import { maxedDevWengine } from '@genshin-optimizer/zzz/db/devData'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  discsToTagMapNodeEntries,
  enemy,
  type FormulaRef,
  loadFormulaSheets,
  own,
  ownBuff,
  Read,
  teamData,
  toTag,
  wengineTagMapNodeEntries,
  withMember,
  withPreset,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import {
  type BuildSolver,
  type BuildSolverArgs,
  createBuildSolver,
} from './index'
import { smallInventory } from './smallInventoryTestUtils'

// Soukaku's gear, scored by the hit of a teammate. Her initial ATK adds to the
// ATK of the squad up to a cap, and so does a set to its DMG.
const support = 'Soukaku'
const dealer = 'Ellen'
const engine = { ...maxedDevWengine('BashfulDemon'), id: 'engine' }
const dealerEngine = { ...maxedDevWengine('DeepSeaVisitor'), id: 'dealer' }
// The initial ATK from which on her buff no longer grows, see
// libs/zzz/docs/recommended-targets.md
const atkCap = 2500

beforeAll(() =>
  loadFormulaSheets([support, dealer], [engine.key, dealerEngine.key])
)

let solver: BuildSolver
beforeEach(() => {
  vi.stubGlobal('Worker', SolverWorker)
  solver = createBuildSolver()
})
afterEach(() => {
  solver.cancel()
  vi.unstubAllGlobals()
})

const { discsBySlot, allBuilds } = smallInventory({
  dmg: 'ice_dmg_',
  set: 'AstralVoice',
})

const maxed = (key: typeof support | typeof dealer) =>
  charTagMapNodeEntries({
    ...initialCharacterData(key),
    level: 60,
    promotion: 5,
    core: 6,
  })

/** The squad with these discs on Soukaku. */
const squad = (discs: ICachedDisc[]) =>
  zzzCalculatorWithEntries([
    ...teamData([dealer, support]),
    ...withMember(
      dealer,
      ...maxed(dealer),
      ...wengineTagMapNodeEntries(dealerEngine),
      ...discsToTagMapNodeEntries(allBuilds[0])
    ),
    ...withMember(
      support,
      ...maxed(support),
      ...wengineTagMapNodeEntries(engine),
      ...discsToTagMapNodeEntries(discs)
    ),
    ownBuff.common.critMode.add('avg'),
    ...withPreset(
      'preset0',
      conditionalEntries('Soukaku', support, null)('flyTheFlag', 1),
      conditionalEntries('AstralVoice', support, null)('astral', 3),
      conditionalEntries('BashfulDemon', support, null)('launch_ex_attack', 4)
    ),
    enemy.common.def.add(953),
    enemy.common.unstun_.add(1),
  ]).withTag({ src: support, dst: support, preset: 'preset0' })

const hit = (name: string) => ({
  ...toTag({ sheet: dealer, name, dim: 'standardDmg' } as FormulaRef)!,
  // Otherwise the solver takes the Agent whose gear changes.
  src: dealer,
  dst: dealer,
})
const target = [
  { tag: hit('BasicAttackFlashFreezeTrimming_2'), multiplier: 3 },
  { tag: hit('BasicAttackFlashFreezeTrimming_0'), multiplier: 2 },
]

// Enough to get past the ones that deal the same.
const numOfBuilds = 100

const idsOf = (build: readonly { id: string }[]) =>
  build.map(({ id }) => id).join()
const piecesOf = (set: DiscSetKey, build: ICachedDisc[]) =>
  build.filter(({ setKey }) => setKey === set).length

// What the squad deals and has with each build, as the sheets show it.
let builds: {
  ids: string
  value: number
  initialAtk: number
  anomProf: number
  astral: number
}[]
let query: BuildSolverArgs
beforeAll(() => {
  builds = allBuilds
    .map((build) => {
      const calc = squad(build)
      return {
        ids: idsOf(build),
        value: target.reduce(
          (sum, { tag, multiplier }) =>
            sum + multiplier * calc.compute(new Read(tag, undefined)).val,
          0
        ),
        initialAtk: calc.compute(own.initial.atk).val,
        anomProf: calc.compute(own.final.anomProf).val,
        astral: piecesOf('AstralVoice', build),
      }
    })
    .sort((a, b) => b.value - a.value)
  query = {
    characterKey: support,
    calc: squad([]),
    target,
    statFilters: [],
    setFilter2: [],
    setFilter4: [],
    allowRainbow: true,
    wengines: [engine],
    discsBySlot,
    numWorkers: 2,
    numOfBuilds,
  }
}, 60000)

/** Which builds have the most of what the calculator says they deal. */
async function findBest(
  args: Partial<BuildSolverArgs>,
  expected: typeof builds
) {
  const found = await solver.findBuilds({ ...query, ...args }, () => {})
  expect(found).toHaveLength(numOfBuilds)
  const byIds = new Map(builds.map((build) => [build.ids, build]))
  return found.map(({ discIds, value }, i) => {
    const build = byIds.get(
      allDiscSlotKeys.map((slot) => discIds[slot]).join()
    )!
    expect(value / build.value).toBeCloseTo(1, 10)
    // Many builds reach the cap and deal the same, so any of them will do.
    expect(value / expected[i].value).toBeCloseTo(1, 10)
    return build
  })
}

test('finds the gear with which a teammate deals the most, of every possible build', async () => {
  expect(builds).toHaveLength(3 ** 6)
  const found = await findBest({}, builds)
  const [best] = found
  // The best builds have the set effect, and more ATK than counts.
  expect(best.initialAtk).toBeGreaterThan(atkCap)
  expect(best.astral).toBeGreaterThanOrEqual(4)
  const capped = found.filter(({ value }) => value === best.value)
  expect(
    new Set(capped.map(({ initialAtk }) => initialAtk)).size
  ).toBeGreaterThan(1)
  // Further down are builds without the cap, and builds without the set.
  expect(
    found.some(({ initialAtk, astral }) => initialAtk < atkCap && astral >= 4)
  ).toBe(true)
  expect(found.some(({ astral }) => astral < 4)).toBe(true)
}, 60000)

test('limits count the stats of the Agent whose gear it is', async () => {
  const minimum = 180
  const legal = builds.filter(({ anomProf }) => anomProf >= minimum)
  const found = await findBest(
    {
      statFilters: [
        {
          tag: { q: 'anomProf', qt: 'final' },
          value: minimum,
          isMax: false,
          disabled: false,
        },
      ],
    },
    legal
  )
  for (const { anomProf } of found)
    expect(anomProf).toBeGreaterThanOrEqual(minimum)
}, 60000)
