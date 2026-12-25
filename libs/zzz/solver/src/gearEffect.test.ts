import { objKeyMap, objMap } from '@genshin-optimizer/common/util'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc, ICachedWengine } from '@genshin-optimizer/zzz/db'
import { own } from '@genshin-optimizer/zzz/formula'
import { beforeAll, expect, test } from 'vitest'
import { type GearEffectArgs, gearCanChange } from './index'
import {
  atkCap,
  discsBySlot,
  engine,
  loadSquadSheets,
  otherEngine,
  severalHits,
  squad,
  support,
  targetTotal,
} from './supportForDealerTestUtils'

beforeAll(loadSquadSheets)

type Discs = GearEffectArgs['discsBySlot']

const args = (
  discs: Discs,
  { on = true, ...change }: Partial<GearEffectArgs> & { on?: boolean } = {}
): GearEffectArgs => ({
  characterKey: support,
  calc: squad([], { on }),
  target: severalHits,
  setFilter2: [],
  setFilter4: [],
  allowRainbow: true,
  wengines: [engine],
  discsBySlot: discs,
  ...change,
})

/** What the squad deals with each build, as the sheets show it. */
function everyHit(
  discs: Discs,
  {
    on = true,
    wengines = [engine],
    allowed = () => true,
  }: {
    on?: boolean
    wengines?: ICachedWengine[]
    allowed?: (build: ICachedDisc[]) => boolean
  } = {}
) {
  const builds = allDiscSlotKeys.reduce<ICachedDisc[][]>(
    (builds, slot) =>
      builds.flatMap((build) => discs[slot].map((disc) => [...build, disc])),
    [[]]
  )
  const found = builds.filter(allowed).flatMap((build) =>
    wengines.map((wengine) => {
      const calc = squad(build, { on, wengine })
      return {
        hit: targetTotal(calc, severalHits),
        atk: calc.compute(own.initial.atk).val,
      }
    })
  )
  expect(found.length).toBeGreaterThan(1)
  const hits = found.map(({ hit }) => hit)
  return {
    differ: Math.max(...hits) / Math.min(...hits) - 1 > 1e-9,
    leastAtk: Math.min(...found.map(({ atk }) => atk)),
  }
}

const change = (edit: (disc: ICachedDisc) => ICachedDisc): Discs =>
  objMap(discsBySlot, (discs) => discs.map(edit))
/** Enough ATK on every disc for any build to pass the cap of her buff. */
const capped = change((disc) => ({
  ...disc,
  substats: [
    { key: 'atk_', upgrades: 5 },
    ...disc.substats.filter(({ key }) => key !== 'atk_').slice(0, 3),
  ],
}))
const withoutAstral = (discs: Discs): Discs =>
  objMap(discs, (list) =>
    list.map((disc) =>
      disc.setKey === 'AstralVoice' ? { ...disc, setKey: 'SwingJazz' } : disc
    )
  )

test('gear matters while a buff that it feeds is on, and not once it is off', async () => {
  expect(everyHit(discsBySlot).differ).toBe(true)
  expect(await gearCanChange(args(discsBySlot))).toBe(true)
  expect(everyHit(discsBySlot, { on: false }).differ).toBe(false)
  expect(await gearCanChange(args(discsBySlot, { on: false }))).toBe(false)
}, 60000)

test('gear doesn’t matter if every build passes the cap of the buff', async () => {
  const discs = withoutAstral(capped)
  const { differ, leastAtk } = everyHit(discs)
  expect(leastAtk).toBeGreaterThan(atkCap)
  expect(differ).toBe(false)
  expect(await gearCanChange(args(discs))).toBe(false)
  // Fewer discs with that ATK are enough to make a choice matter.
  const [, ...rest] = allDiscSlotKeys
  const less = {
    ...discs,
    ...objKeyMap(rest, (slot) => withoutAstral(discsBySlot)[slot]),
  }
  expect(everyHit(less).differ).toBe(true)
  expect(await gearCanChange(args(less))).toBe(true)
}, 60000)

test('a set matters unless the rules put it in every build', async () => {
  expect(everyHit(capped).differ).toBe(true)
  expect(await gearCanChange(args(capped))).toBe(true)
  const astral = (build: ICachedDisc[]) =>
    build.filter(({ setKey }) => setKey === 'AstralVoice').length >= 4
  expect(everyHit(capped, { allowed: astral }).differ).toBe(false)
  for (const allowRainbow of [true, false])
    expect(
      await gearCanChange(
        args(capped, { setFilter4: ['AstralVoice'], allowRainbow })
      )
    ).toBe(false)
  // Two sets to choose from again
  expect(
    await gearCanChange(
      args(capped, {
        setFilter4: ['AstralVoice', 'FreedomBlues'],
        allowRainbow: false,
      })
    )
  ).toBe(true)
}, 60000)

test('the choice of the W-Engine counts too', async () => {
  const wengines = [engine, otherEngine]
  const discs = withoutAstral(capped)
  expect(everyHit(discs, { wengines }).differ).toBe(true)
  expect(await gearCanChange(args(discs, { wengines }))).toBe(true)
}, 60000)

test('says nothing about gear without a choice, or when no build is allowed', async () => {
  const one = objMap(discsBySlot, (discs) => discs.slice(0, 1))
  expect(await gearCanChange(args(one, { on: false }))).toBe(true)
  expect(
    await gearCanChange(
      args(discsBySlot, {
        on: false,
        setFilter4: ['ChaosJazz'],
        allowRainbow: false,
      })
    )
  ).toBe(true)
}, 60000)
