import { formulas } from '../testFormulas'
import { squad } from './testSquad'

const key = 'NangongYu' as const
type Hit = keyof (typeof formulas)[typeof key] & string

const isImpactHit = (hit: string) =>
  hit.startsWith('BasicAttackAdorableExplosiveImpact_')
/** Every attack hit on the sheet, all of which deal Daze */
const allHits = Object.keys(formulas[key])
  .filter((name) => name.endsWith(':dazeBuildup'))
  .map((name) => name.split(':')[0])
const impactHits = allHits.filter(isImpactHit)
const otherHits = allHits.filter((hit) => !isImpactHit(hit))
const teammateHit = 'BasicAttackThunderbolt_0'

/** Nangong Yu and Anby. M5 and M6 have the same skill levels. */
const build = (mindscape: number, conds: Record<string, number> = {}) =>
  squad([{ key, mindscape, conds }, { key: 'Anby' }], [], 'nonCrit')
type Build = ReturnType<typeof build>

/**
 * Each listed value of `hit` in `on`, over the one in `off`. DMG and buildup
 * are undefined for a hit that has none, e.g. a Defensive Assist.
 */
function gains(on: Build, off: Build, hit: string) {
  const values = (dim: 'standardDmg' | 'anomBuildup' | 'dazeBuildup') => {
    const name = `${hit}:${dim}` as Hit
    return [on.formula(key, name), off.formula(key, name)] as const
  }
  const ratio = ([onValue, offValue]: readonly [number, number]) => {
    if (offValue === 0) expect(onValue, hit).toBe(0)
    return offValue === 0 ? undefined : onValue / offValue
  }
  const daze = values('dazeBuildup')
  expect(daze[1], hit).toBeGreaterThan(0)
  return {
    dmg: ratio(values('standardDmg')),
    daze: daze[0] / daze[1],
    buildup: ratio(values('anomBuildup')),
  }
}

function expectGains(
  on: Build,
  off: Build,
  hits: readonly string[],
  { dmg = 1, daze = 1, buildup = 1 }
) {
  for (const hit of hits) {
    const gain = gains(on, off, hit)
    if (gain.dmg !== undefined) expect(gain.dmg, `${hit} DMG`).toBeCloseTo(dmg)
    expect(gain.daze, `${hit} Daze`).toBeCloseTo(daze)
    if (gain.buildup !== undefined)
      expect(gain.buildup, `${hit} buildup`).toBeCloseTo(buildup)
  }
}

function expectTeammateUnchanged(on: Build, off: Build) {
  for (const dim of ['standardDmg', 'anomBuildup', 'dazeBuildup']) {
    const name = `${teammateHit}:${dim}` as never
    expect(off.formula('Anby', name)).toBeGreaterThan(0)
    expect(on.formula('Anby', name)).toBeCloseTo(off.formula('Anby', name))
  }
}

it('lists the four Adorable Explosive Impact hits and the other attacks', () => {
  expect(impactHits).toHaveLength(4)
  expect(otherHits.length).toBeGreaterThan(0)
  // Only the coordinated third hit has no Anomaly Buildup
  const s = build(0)
  expect(impactHits.map((hit) => gains(s, s, hit).buildup)).toEqual([
    1,
    1,
    1,
    undefined,
  ])
  for (const hit of impactHits) expect(gains(s, s, hit).dmg).toBe(1)
})

// ZZZ 3.4 text, HakushinData c89ce79, character/1511.json:278
describe('Nangong Yu — precise charging', () => {
  const on = build(0, { preciseCharging: 1 })
  const off = build(0)

  it('raises only the Daze of every Adorable Explosive Impact hit by 20%', () => {
    expectGains(on, off, impactHits, { daze: 1.2 })
  })

  it('changes no other attack and no teammate', () => {
    expectGains(on, off, otherHits, {})
    expectTeammateUnchanged(on, off)
  })
})

// ZZZ 3.4 Mindscape text, HakushinData c89ce79, character/1511.json:1582
describe('Nangong Yu — M1 enemy RES reduction', () => {
  const nonCritDmg = (
    member: 'NangongYu' | (typeof teammates)[number][0],
    mindscape: number,
    conds: Record<string, number>
  ) =>
    squad(
      [{ key, mindscape, conds }, { key: member === key ? 'Anby' : member }],
      [],
      'nonCrit'
    ).formula(member, 'standardDmgInst' as never)
  // The squad helper gives the enemy 10% Fire RES and 0 to the rest
  const teammates = [
    ['Ellen', 1.18],
    ['Miyabi', 1.18],
    ['Anby', 1.18],
    ['Piper', 1.18],
    ['Nicole', 1.18],
    ['Velina', 1.18],
    ['Koleda', 1.08 / 0.9],
  ] as const

  it.each([[key, 1.18] as const, ...teammates])(
    'raises the damage of %s by the RES lost',
    (member, ratio) => {
      const off = nonCritDmg(member, 1, {})
      expect(off).toBeGreaterThan(0)
      expect(nonCritDmg(member, 1, { m1Debuff: 1 }) / off).toBeCloseTo(ratio)
    }
  )

  it('is independent of the Core Passive buff', () => {
    const dmg = (coreBuff: number, m1Debuff: number) =>
      nonCritDmg('Anby', 1, { coreBuff, m1Debuff })
    expect(dmg(1, 0) / dmg(0, 0)).toBeCloseTo(1.25)
    expect(dmg(1, 1) / dmg(1, 0)).toBeCloseTo(1.18)
  })

  it('does nothing below M1', () => {
    expect(nonCritDmg('Anby', 0, { m1Debuff: 1 })).toBeCloseTo(
      nonCritDmg('Anby', 0, {})
    )
  })
})

describe('Nangong Yu — M4', () => {
  it.each([
    [3, 0],
    [4, 40],
    [6, 40],
  ])('at M%i always adds %i Anomaly Proficiency', (mindscape, bonus) => {
    const s = build(mindscape)
    // 93 base and 120 from the Core Passive at Core F
    expect(s.final(key, 'anomProf')).toBeCloseTo(213 + bonus)
    expect(s.final('Anby', 'anomProf')).toBeCloseTo(
      build(0).final('Anby', 'anomProf')
    )
  })

  it("raises Adorable Explosive Impact's buildup by 35%, and nothing else", () => {
    // M3 and M4 have the same skill levels
    const [m3, m4] = [build(3), build(4)]
    expectGains(m4, m3, impactHits, { buildup: 1.35 })
    expectGains(m4, m3, otherHits, {})
    expectTeammateUnchanged(m4, m3)
  })
})

describe('Nangong Yu — M6 Daze', () => {
  it("raises the Daze of all Nangong Yu's attacks by 50%, and no teammate's", () => {
    const [m5, m6] = [build(5), build(6)]
    expectGains(m6, m5, [...impactHits, ...otherHits], { daze: 1.5 })
    expectTeammateUnchanged(m6, m5)
  })

  it('adds to precise charging and the Core Passive buff', () => {
    const on = build(6, { preciseCharging: 1, coreBuff: 1 })
    const off = build(5)
    // 1 + 20% precise charging + 50% M6 + 20% Core buff
    for (const hit of impactHits)
      expect(gains(on, off, hit).daze).toBeCloseTo(1.9)
    // The other attacks don't get precise charging
    for (const hit of otherHits)
      expect(gains(on, off, hit).daze).toBeCloseTo(1.7)
  })
})
