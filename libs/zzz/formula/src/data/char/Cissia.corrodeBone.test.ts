import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { formulas } from '../testFormulas'
import { enemy } from '../util'
import { squad } from './testSquad'

const key = 'Cissia' as const
type Hit = keyof (typeof formulas)[typeof key] & string
type Squad = ReturnType<typeof squad>

const corrodeBone = 'CorrodeBone_0'
const serpentsKiss = 'BasicAttackSerpentsKiss_0'
const allHits = Object.keys(formulas[key])
  .filter((name) => name.endsWith(':standardDmg'))
  .map((name) => name.split(':')[0])
const otherHits = allHits.filter((hit) => hit !== corrodeBone)

const dmg = (s: Squad, hit: string) =>
  s.formula(key, `${hit}:standardDmg` as Hit)
const daze = (s: Squad, hit: string) =>
  s.formula(key, `${hit}:dazeBuildup` as Hit)

it("lists Corrode Bone, Serpent's Kiss and other hits", () => {
  expect(allHits).toContain(corrodeBone)
  expect(otherHits).toContain(serpentsKiss)
  expect(otherHits.length).toBeGreaterThan(5)
})

// Core Passive text, HakushinData c89ce79, character/1521.json:1488, 1530 and 1572.
// DMG Multipliers at skill level 11 from the same file: Corrode Bone
// 126.8% + 10 × 11.6% = 242.8%, Serpent's Kiss 504.2% + 10 × 45.9% = 963.2%.
describe("Cissia — Corrode Bone's extra ATK", () => {
  const build = (core: number) => squad([{ key, core }], [], 'nonCrit')

  it.each([
    [6, 3.35],
    [3, 2.81],
    [0, 2.27],
  ])('at Core level %i, adds %f × ATK', (core, extra) => {
    const s = build(core)
    expect(
      (dmg(s, corrodeBone) / dmg(s, serpentsKiss)) * 9.632 - 2.428
    ).toBeCloseTo(extra)
  })

  it('goes to no other hit', () => {
    const perAtk = (core: number, hit: string) => {
      const s = build(core)
      return dmg(s, hit) / s.final(key, 'atk')
    }
    for (const hit of otherHits)
      expect(perAtk(6, hit), hit).toBeCloseTo(perAtk(0, hit))
  })
})

// Core Passive text, HakushinData c89ce79, character/1521.json:1572. Daze
// Multipliers at skill level 11 from the same file: Corrode Bone
// 155.1% + 10 × 7.1% = 226.1%, Serpent's Kiss 179.7% + 10 × 8.2% = 261.7%.
describe("Cissia — Corrode Bone's Daze by Electric Agents in the squad", () => {
  const build = (teammates: readonly CharacterKey[]) =>
    squad([{ key }, ...teammates.map((key) => ({ key }))], [], 'nonCrit')
  const squads: [CharacterKey[], number][] = [
    [[], 1.4],
    [['Ellen', 'Koleda'], 1.4],
    [['Ellen', 'Anby'], 1.6],
    [['Grace', 'Anby'], 1.6],
  ]

  it.each(squads)(
    'with teammates %j, deals %f times the Daze',
    (mates, mult) => {
      const s = build(mates)
      expect(
        (daze(s, corrodeBone) / daze(s, serpentsKiss)) * 2.617
      ).toBeCloseTo(2.261 * mult)
    }
  )

  it("changes no other hit's Daze, and no DMG", () => {
    const alone = build([])
    const electric = build(['Grace', 'Anby'])
    for (const hit of otherHits)
      expect(daze(electric, hit), hit).toBeCloseTo(daze(alone, hit))
    for (const hit of allHits)
      expect(dmg(electric, hit), hit).toBeCloseTo(dmg(alone, hit))
  })
})

// Corrode Bone skill text, HakushinData c89ce79, character/1521.json:271
describe("Cissia — Corrode Bone's CRIT Rate stacks", () => {
  const build = (stacks: number) =>
    squad([{ key, conds: { corrodeBone: stacks } }, { key: 'Anby' }])

  it.each([
    [1, 0.06],
    [2, 0.12],
    [3, 0.18],
    [4, 0.18],
  ])('%i stacks give only Cissia +%f CRIT Rate', (stacks, bonus) => {
    const [off, on] = [build(0), build(stacks)]
    const gain = (member: CharacterKey) =>
      on.final(member, 'crit_') - off.final(member, 'crit_')
    expect(gain(key)).toBeCloseTo(bonus, 5)
    expect(gain('Anby')).toBeCloseTo(0, 5)
  })

  it("raises the average DMG of all of Cissia's hits", () => {
    const [off, on] = [build(0), build(3)]
    // 5% CRIT Rate and 50% CRIT DMG without gear: 1 + 0.05 × 0.5 = 1.025,
    // and 1 + 0.23 × 0.5 = 1.115 with 3 stacks
    for (const hit of allHits)
      expect(dmg(on, hit), hit).toBeCloseTo((dmg(off, hit) * 1.115) / 1.025)
  })
})

// Mindscape 1 text, HakushinData c89ce79, character/1521.json:1592
describe("Cissia — M1 Corrode Bone's Electric RES ignore", () => {
  const build = (mindscape: number) =>
    squad(
      [{ key, mindscape }],
      [enemy.common.res_.electric.add(0.2)],
      'nonCrit'
    )

  it('ignores 10% Electric RES with Corrode Bone only', () => {
    const [m0, m1] = [build(0), build(1)]
    // 20% RES, then 10%
    expect(dmg(m1, corrodeBone) / dmg(m0, corrodeBone)).toBeCloseTo(
      0.9 / 0.8,
      5
    )
    for (const hit of otherHits)
      expect(dmg(m1, hit), hit).toBeCloseTo(dmg(m0, hit))
  })
})

// Mindscape 2 text, HakushinData c89ce79, character/1521.json:1598
describe("Cissia — M2 Serpent's Kiss", () => {
  const build = (mindscape: number) =>
    squad([{ key, mindscape }], [], 'nonCrit')

  it("raises Serpent's Kiss DMG by 35% and no other hit", () => {
    const [m1, m2] = [build(1), build(2)]
    expect(dmg(m2, serpentsKiss) / dmg(m1, serpentsKiss)).toBeCloseTo(1.35, 5)
    for (const hit of allHits.filter((hit) => hit !== serpentsKiss))
      expect(dmg(m2, hit), hit).toBeCloseTo(dmg(m1, hit))
  })

  it("leaves Serpent's Kiss Daze unchanged", () => {
    expect(daze(build(2), serpentsKiss)).toBeCloseTo(
      daze(build(1), serpentsKiss)
    )
  })
})
