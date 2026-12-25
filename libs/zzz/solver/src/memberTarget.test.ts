import { allDiscSlotKeys, type DiscSetKey } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import { own } from '@genshin-optimizer/zzz/formula'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import {
  type BuildSolver,
  type BuildSolverArgs,
  createBuildSolver,
} from './index'
import {
  allBuilds,
  atkCap,
  loadSquadSheets,
  searchArgs,
  severalHits,
  squad,
  targetTotal,
} from './supportForDealerTestUtils'

beforeAll(loadSquadSheets)

let solver: BuildSolver
beforeEach(() => {
  vi.stubGlobal('Worker', SolverWorker)
  solver = createBuildSolver()
})
afterEach(() => {
  solver.cancel()
  vi.unstubAllGlobals()
})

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
        value: targetTotal(calc, severalHits),
        initialAtk: calc.compute(own.initial.atk).val,
        anomProf: calc.compute(own.final.anomProf).val,
        astral: piecesOf('AstralVoice', build),
      }
    })
    .sort((a, b) => b.value - a.value)
  query = { ...searchArgs(), numOfBuilds }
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
