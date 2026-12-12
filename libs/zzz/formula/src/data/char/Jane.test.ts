import { formulas } from '../testFormulas'
import { own, ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'Jane'
const onslaught = 'EXSpecialAttackAerialSweepOnslaught_0'
const clearout = 'EXSpecialAttackAerialSweepClearout_0'
const dimensions = ['anomBuildup', 'dazeBuildup', 'standardDmg']

function jane(build: Omit<SquadMember, 'key'> = {}) {
  return squad([{ key, potential: 1, conds: { passion: 1 }, ...build }])
}

// ZZZ 3.4, HakushinData c89ce79, character/1261.json:1305-1360
// (1261031) and :277 (Passion's 25% Physical Anomaly Buildup Rate).
it.each([
  [1, 1, 5.951, 4.872],
  [6, 11, 11.361, 7.092],
])(
  'at Potential Lv. %i uses Special Attack Lv. %i regardless of Dodge',
  (potential, special, dmg, daze) => {
    const result = jane({ potential, skills: { special } })
    const otherDodge = jane({ potential, skills: { special, dodge: 2 } })
    // The reference hit uses 150% ATK with the same CRIT and enemy factors.
    expect(result.formula(key, `${onslaught}:standardDmg`)).toBeCloseTo(
      (result.formula(key, 'standardDmgInst') * dmg) / 1.5
    )
    expect(result.formula(key, `${onslaught}:dazeBuildup`)).toBeCloseTo(
      result.final(key, 'impact') * daze
    )
    expect(result.formula(key, `${onslaught}:anomBuildup`)).toBeCloseTo(
      4.9191 * (result.final(key, 'anomMas') / 100) * 1.25
    )
    for (const q of dimensions) {
      const name = `${onslaught}:${q}`
      expect(otherDodge.formula(key, name)).toEqual(result.formula(key, name))
    }
  }
)

// ZZZ 3.4, HakushinData c89ce79, character/1261.json:2043-2059.
it.each([3, 5])(
  'M%i adds two Special Attack levels to Onslaught',
  (mindscape) => {
    const boosted = jane({ mindscape, skills: { special: 5 } })
    const leveled = jane({ mindscape: mindscape - 1, skills: { special: 7 } })
    for (const q of dimensions) {
      const name = `${onslaught}:${q}`
      expect(boosted.formula(key, name)).toEqual(leveled.formula(key, name))
    }
  }
)

it('leaves existing Jane results unchanged when Onslaught unlocks', () => {
  const locked = jane({ potential: 0 })
  const unlocked = jane()
  for (const name of Object.keys(formulas.Jane)) {
    if (name.startsWith(`${onslaught}:`)) continue
    expect(unlocked.formula(key, name), name).toEqual(locked.formula(key, name))
  }
})

it('applies each eligible DMG bonus once and keeps Clearout separate', () => {
  const { dmg_, common_dmg_ } = ownBuff.combat
  const ex = dmg_.addWithDmgType('exSpecial', 0.2)
  const dash = dmg_.addWithDmgType('dash', 0.3)
  const general = common_dmg_.add(0.4)
  const physical = dmg_.physical.add(0.1)
  const base = jane()
  for (const [stats, onslaughtFactor, clearoutFactor] of [
    [ex, 1.2, 1.2],
    [dash, 1.3, 1],
    [[general], 1.4, 1.4],
    [[physical], 1.1, 1.1],
    [[...ex, ...dash, general, physical], 2, 1.7],
  ] as const) {
    const buffed = jane({ stats: [...stats] })
    for (const [hit, factor] of [
      [onslaught, onslaughtFactor],
      [clearout, clearoutFactor],
    ] as const) {
      const name = `${hit}:standardDmg`
      expect(buffed.formula(key, name), hit).toBeCloseTo(
        base.formula(key, name) * factor
      )
    }
  }
})

it('keeps unavailable Onslaught at zero even with flat DMG', () => {
  const stats = [ownBuff.combat.flat_dmg.add(100)]
  for (const result of [
    jane({ potential: 0, stats }),
    jane({ conds: {}, stats }),
  ])
    expect(result.formula(key, `${onslaught}:standardDmg`)).toEqual(0)
})

// ZZZ 3.4, HakushinData c89ce79, character/1261.json:1183-1186, 2110-2170.
it('lists Onslaught once per dimension only in Passion from Potential Lv. 1', () => {
  for (const [potential, passion, available] of [
    [1, 1, true],
    [6, 1, true],
    [0, 1, false],
    [1, 0, false],
    [6, 0, false],
  ] as const) {
    const result = jane({ potential, conds: { passion } })
    const listed = result.calc
      .withTag({ src: key, dst: key })
      .listFormulas(own.listing.formulas)
    const channels = (hit: string) =>
      listed
        .filter(({ tag }) => tag.name === hit)
        .map(({ tag }) => tag.q)
        .sort()
    expect(channels(clearout)).toEqual(dimensions)
    expect(channels(onslaught)).toEqual(available ? dimensions : [])
    if (!available)
      for (const q of dimensions)
        expect(result.formula(key, `${onslaught}:${q}`)).toEqual(0)
  }
})
