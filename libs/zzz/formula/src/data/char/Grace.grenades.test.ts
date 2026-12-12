import { own, ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

// 3.4 HakushinData c89ce79, character/1181.json:717–974, 1594–1611
// and 1661–1721. Logs A, B and D in #78 identify
// the EX and regular Special Attack tags and the Vortex hit splits.
const key = 'Grace'
const vortex = 'VortexClusterGrenadeBaseMultiplier_0'
const pulse = 'PulseGrenadeMultiplier_0'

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
  multiplier: number
) {
  const listed = build.calc
    .withTag({ src: key, dst: key })
    .listFormulas(own.listing.formulas)
    .filter(({ tag }) => tag.name === hit)
  expect(listed.map(({ tag }) => tag.q).sort(), hit).toEqual(
    multiplier ? ['anomBuildup', 'dazeBuildup', 'standardDmg'] : []
  )
  expect(build.formula(key, `${hit}:standardDmg`), hit).toBeCloseTo(
    build.final(key, 'atk') * multiplier
  )
  expect(build.formula(key, `${hit}:dazeBuildup`), hit).toBe(0)
  expect(build.formula(key, `${hit}:anomBuildup`), hit).toBe(0)
}

it.each([
  // Potential, full Zap, Special level, Mindscape, Vortex and Pulse multipliers
  [0, 1, 1, 0, 0, 0],
  [1, 0, 1, 0, 0, 0.42],
  [1, 1, 1, 0, 0.875, 0.42],
  [6, 1, 12, 0, 1.755, 0.849],
  [1, 1, 10, 3, 1.755, 0.849],
  [1, 1, 8, 5, 1.755, 0.849],
])(
  'lists each available grenade once at Potential %i, full Zap %i, Special Lv. %i, M%i',
  (potential, fullZap, special, mindscape, vortexMult, pulseMult) => {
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

it('scales both grenades with ATK independently of Assist level', () => {
  const build = grace({
    skills: { special: 1, assist: 1 },
    stats: [ownBuff.combat.atk.add(500)],
  })
  expectGrenade(build, vortex, 0.875)
  expectGrenade(build, pulse, 0.42)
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
  expect(on.formula(key, 'abloomDmgInst')).toBeGreaterThan(
    off.formula(key, 'abloomDmgInst')
  )
  const direct = `${pulse}:standardDmg`
  expect(on.formula(key, direct)).toBe(off.formula(key, direct))
})

it('leaves the original grenade targets unchanged when the extras unlock', () => {
  const locked = grace({ potential: 0, skills: { special: 1 } })
  const unlocked = grace({ skills: { special: 1 } })
  for (const [hit, multiplier] of [
    ['SpecialAttackObstructionRemoval_0', 0.421],
    ['EXSpecialAttackSuperchargedObstructionRemoval_0', 1.669],
    ['SpecialAttackObstructionRemovalCycle_0', 5.634],
  ] as const) {
    const target = `${hit}:standardDmg`
    expect(unlocked.formula(key, target)).toBeCloseTo(
      unlocked.final(key, 'atk') * multiplier
    )
    expect(unlocked.formula(key, target)).toBe(locked.formula(key, target))
  }
})
