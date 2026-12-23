import { own, ownBuff } from '../util'
import { expectEnhancedFlatDmg } from './testEnhancedAttacks'
import { type SquadMember, squad } from './testSquad'

// 3.4 HakushinData c89ce79, character/1181.json:717–974, 1594–1611
// and 1661–1721. Logs A, B and D in #78 identify
// the EX and regular Special Attack tags and the Vortex hit splits.
const key = 'Grace'
const vortex = 'VortexClusterGrenadeBaseMultiplier_0'
const pulse = 'PulseGrenadeMultiplier_0'
const cycle = 'SpecialAttackObstructionRemovalCycle_0'

// Remove DEF and CRIT so unbuffed damage is ATK × DMG Multiplier.
function grace({ stats = [], ...options }: Omit<SquadMember, 'key'> = {}) {
  return squad(
    [
      {
        key,
        potential: 1,
        conds: { fullZap: 1 },
        stats: [ownBuff.combat.defIgn_.add(1), ...stats],
        ...options,
      },
    ],
    [],
    'nonCrit'
  )
}

function expectGrenade(
  build: ReturnType<typeof grace>,
  hit: string,
  multiplier: number | null
) {
  const listed = build.calc
    .withTag({ src: key, dst: key })
    .listFormulas(own.listing.formulas)
    .filter(({ tag }) => tag.name === hit)
  expect(listed.map(({ tag }) => tag.q).sort(), hit).toEqual(
    multiplier !== null ? ['anomBuildup', 'dazeBuildup', 'standardDmg'] : []
  )
  expect(build.formula(key, `${hit}:standardDmg`), hit).toBeCloseTo(
    build.final(key, 'atk') * (multiplier ?? 0)
  )
  expect(build.formula(key, `${hit}:dazeBuildup`), hit).toBe(0)
  expect(build.formula(key, `${hit}:anomBuildup`), hit).toBe(0)
}

// null means unavailable. A zero multiplier would still be listed.
const level1 = { vortexMult: 0.875, pulseMult: 0.42 }
const level12 = { vortexMult: 1.755, pulseMult: 0.849 }
it.each([
  {
    potential: 0,
    fullZap: 1,
    special: 1,
    mindscape: 0,
    vortexMult: null,
    pulseMult: null,
  },
  {
    potential: 1,
    fullZap: 0,
    special: 1,
    mindscape: 0,
    vortexMult: null,
    pulseMult: level1.pulseMult,
  },
  { potential: 1, fullZap: 1, special: 1, mindscape: 0, ...level1 },
  { potential: 6, fullZap: 1, special: 12, mindscape: 0, ...level12 },
  { potential: 1, fullZap: 1, special: 10, mindscape: 3, ...level12 },
  { potential: 1, fullZap: 1, special: 8, mindscape: 5, ...level12 },
])(
  'lists each available grenade once at Potential $potential, full Zap $fullZap, Special Lv. $special, M$mindscape',
  ({ potential, fullZap, special, mindscape, vortexMult, pulseMult }) => {
    const build = grace({
      potential,
      mindscape,
      conds: { fullZap },
      skills: { special },
    })
    expectGrenade(build, vortex, vortexMult)
    expectGrenade(build, pulse, pulseMult)
  }
)

// character/1181.json:886-943 has the skill at Potential Lv. 1+ only
it.each([
  [0, false],
  [1, true],
  [6, true],
])('at Potential Lv. %i lists Cycle: %s', (potential, unlocked) => {
  const build = grace({ potential, skills: { special: 1 } })
  const listed = build.calc
    .withTag({ src: key, dst: key })
    .listFormulas(own.listing.formulas)
    .filter(({ tag }) => tag.name === cycle)
  expect(listed.map(({ tag }) => tag.q).sort()).toEqual(
    unlocked ? ['anomBuildup', 'dazeBuildup', 'standardDmg'] : []
  )
  // One of 29 throws: 1181018 / 29
  expect(build.formula(key, `${cycle}:standardDmg`)).toBeCloseTo(
    unlocked ? (build.final(key, 'atk') * 5.634) / 29 : 0
  )
  for (const buildup of ['dazeBuildup', 'anomBuildup'] as const)
    expect(build.formula(key, `${cycle}:${buildup}`) > 0, buildup).toBe(
      unlocked
    )
})

it('applies flat DMG once only to available grenades', () => {
  expectEnhancedFlatDmg(key, [pulse, cycle])
  expectEnhancedFlatDmg(key, [vortex], { fullZap: 1 })
})

it('scales both grenades with ATK independently of Assist level', () => {
  const build = grace({
    skills: { special: 1, assist: 1 },
    stats: [ownBuff.combat.atk.add(500)],
  })
  expectGrenade(build, vortex, level1.vortexMult)
  expectGrenade(build, pulse, level1.pulseMult)
  const other = grace({
    skills: { special: 1, assist: 12 },
    stats: [ownBuff.combat.atk.add(500)],
  })
  for (const hit of [vortex, pulse]) {
    const target = `${hit}:standardDmg`
    expect(other.formula(key, target)).toBe(build.formula(key, target))
  }
})

it('applies Electric to both grenades, regular Special to Pulse and Assist to neither', () => {
  const dmg = ownBuff.combat.dmg_
  const base = grace()
  const electric = grace({ stats: [dmg.electric.add(0.5)] })
  const special = grace({ stats: dmg.addWithDmgType('special', 0.5) })
  const assist = grace({ stats: dmg.addWithSkillType('assistSkill', 0.5) })
  for (const hit of [vortex, pulse]) {
    const target = `${hit}:standardDmg`
    const damage = base.formula(key, target)
    expect(electric.formula(key, target)).toBeCloseTo(damage * 1.5)
    expect(special.formula(key, target)).toBeCloseTo(
      damage * (hit === pulse ? 1.5 : 1)
    )
    expect(assist.formula(key, target)).toBe(damage)
  }
})

it('applies the 0.20 EX bonus only to Vortex', () => {
  // Log A, 73.881/73.897 s with EX bonus and 122.298/122.313 s without.
  // Divide by each Lv. 12 Base DMG to isolate the DMG Bonus Multiplier.
  const dmg = ownBuff.combat.dmg_
  const shared = ownBuff.combat.common_dmg_.add(1.172)
  const skills = { special: 12 }
  const on = grace({
    skills,
    stats: [shared, ...dmg.addWithDmgType('exSpecial', 0.2)],
  })
  const off = grace({ skills, stats: [shared] })
  for (const [hit, multiplier, boosted] of [
    [vortex, 1.755, 2.372],
    [pulse, 0.849, 2.172],
  ] as const) {
    const target = `${hit}:standardDmg`
    const base = off.final(key, 'atk') * multiplier
    expect(on.formula(key, target) / base).toBeCloseTo(boosted, 6)
    expect(off.formula(key, target) / base).toBeCloseTo(2.172, 6)
  }
})

it('keeps Pulse direct damage separate from the conditional Abloom', () => {
  const off = grace()
  const on = grace({ conds: { fullZap: 1, abloom: 1 } })
  // 3.4 char_Grace_gen.json, special.Pulse: 280% of the original Shock
  expect(on.formula(key, 'grenadeAbloomDmg')).toBeCloseTo(
    2.8 * on.formula(key, 'anomalyDmgInst')
  )
  expect(off.formula(key, 'grenadeAbloomDmg')).toBe(0)
  const direct = `${pulse}:standardDmg`
  expect(on.formula(key, direct)).toBe(off.formula(key, direct))
})

it('triggers no Abloom below Potential Lv. 1, even when set to', () => {
  const locked = grace({ potential: 0, conds: { abloom: 1 } })
  expect(locked.formula(key, 'grenadeAbloomDmg')).toBe(0)
  const listed = locked.calc
    .withTag({ src: key, dst: key })
    .listFormulas(own.listing.formulas)
    .map(({ tag }) => tag.name)
  expect(listed).not.toContain('grenadeAbloomDmg')
})

it('leaves the original grenade targets unchanged when the extras unlock', () => {
  const locked = grace({ potential: 0, skills: { special: 1 } })
  const unlocked = grace({ skills: { special: 1 } })
  for (const [hit, multiplier] of [
    ['SpecialAttackObstructionRemoval_0', 0.421],
    // Both grenades: 1181006 * 2
    ['EXSpecialAttackSuperchargedObstructionRemoval_0', 3.338],
  ] as const) {
    const target = `${hit}:standardDmg`
    expect(unlocked.formula(key, target)).toBeCloseTo(
      unlocked.final(key, 'atk') * multiplier
    )
    expect(unlocked.formula(key, target)).toBe(locked.formula(key, target))
  }
})
