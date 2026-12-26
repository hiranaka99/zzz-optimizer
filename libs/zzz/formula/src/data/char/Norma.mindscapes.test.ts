import type { formulas } from '../testFormulas'
import { enemy, ownBuff, type TagMapNodeEntries } from '../util'
import { squad } from './testSquad'

const key = 'Norma'
type Hit = keyof (typeof formulas)[typeof key] & string

// 3.4 char_Norma_gen.json mindscapes.1 and stats/Data/Characters/Norma.json
// (M1: All-Attribute DMG RES −15%), from HakushinData c89ce79 character/1571.json.
describe('Norma — M1 Warhead hit', () => {
  it.each([
    [0, 0, 0],
    [0, 1, 0],
    [1, 0, 0],
    [1, 1, 0.15],
    [6, 1, 0.15],
  ])(
    'at M%i with the setting at %i lowers the enemy RES to all attributes by %f',
    (mindscape, warheadHit, resRed) => {
      const { calc } = squad([
        { key, mindscape, conds: { warheadHit } },
        { key: 'Ellen' },
      ])
      for (const res of [
        enemy.common.resRed_.fire,
        enemy.common.resRed_.ice,
        enemy.common.resRed_.physical,
        enemy.common.resRed_.electric,
        enemy.common.resRed_.ether,
      ])
        expect(calc.compute(res).val).toBeCloseTo(resRed)
    }
  )

  it("raises a teammate's hit as an enemy debuff", () => {
    const build = (warheadHit: number) =>
      squad(
        [{ key, mindscape: 1, conds: { warheadHit } }, { key: 'Ellen' }],
        [],
        'nonCrit'
      ).formula('Ellen', 'standardDmgInst')
    // Ellen is Ice; the squad helper leaves enemy Ice RES at 0
    expect(build(1) / build(0)).toBeCloseTo(1.15)
  })
})

// 3.4 char_Norma_gen.json mindscapes.6 and stats/Data/Characters/Norma.json
// (M6: 200% ATK missiles, Armor-Piercing Daze +30%, High-Explosive DMG +30%).
describe('Norma — M6 warheads', () => {
  // Initial CRIT Rate stays at or below 50%, so the Core Passive Daze bonus is 0
  const build = (mindscape: number, stats: TagMapNodeEntries = []) =>
    squad([{ key, mindscape, stats }, { key: 'Ellen' }], [], 'nonCrit')
  // M5 has the same skill levels as M6 (M3 and M5 each add 2)
  const m5 = build(5)
  const m6 = build(6)
  const ratio = (name: Hit) => m6.formula(key, name) / m5.formula(key, name)

  const armorPiercing = [
    'EXSpecialAttackEnNahBarrage_1',
    'EXSpecialAttackEnNahBarrage_4',
    'EXSpecialAttackExplosiveExperiment_0',
  ] as const
  const highExplosive = [
    'EXSpecialAttackEnNahBarrage_2',
    'EXSpecialAttackEnNahBarrage_5',
    'EXSpecialAttackExplosiveExperiment_1',
  ] as const
  const unchanged = [
    'EXSpecialAttackEnNahBarrage_0',
    'EXSpecialAttackEnNahBarrage_3',
    'SpecialAttackTargetPractice_0',
    'SpecialAttackThermalShutdown_0',
    'BasicAttackEngineeringInsurance_0',
    'ChainAttackImpactDrill_0',
    'UltimateDoctrineOfSuperiorFirepower_0',
  ] as const

  it('keeps initial CRIT Rate at or below 50%', () => {
    expect(m6.initial(key, 'crit_')).toBeLessThanOrEqual(0.5)
  })

  it.each(armorPiercing)(
    'Armor-Piercing Warhead %s deals 1.3× Daze and the same DMG',
    (hit) => {
      expect(ratio(`${hit}:dazeBuildup`)).toBeCloseTo(1.3)
      expect(ratio(`${hit}:standardDmg`)).toBeCloseTo(1)
    }
  )

  it.each(highExplosive)(
    'High-Explosive Warhead %s gains +30% DMG Bonus and the same Daze',
    (hit) => {
      expect(ratio(`${hit}:standardDmg`)).toBeCloseTo(1.3)
      expect(ratio(`${hit}:dazeBuildup`)).toBeCloseTo(1)
    }
  )

  it.each(unchanged)('%s is unchanged', (hit) => {
    expect(ratio(`${hit}:standardDmg`)).toBeCloseTo(1)
    expect(ratio(`${hit}:dazeBuildup`)).toBeCloseTo(1)
  })

  it.each([...armorPiercing, ...highExplosive])(
    '%s stays a Fire, EX Special Attack hit',
    (hit) => {
      const name: Hit = `${hit}:standardDmg`
      const base = m5.formula(key, name)
      const { dmg_ } = ownBuff.combat
      expect(build(5, [dmg_.fire.add(0.5)]).formula(key, name)).toBeCloseTo(
        base * 1.5
      )
      expect(
        build(5, dmg_.addWithDmgType('exSpecial', 0.5)).formula(key, name)
      ).toBeCloseTo(base * 1.5)
    }
  )
})

describe('Norma — M6 missiles', () => {
  const missile = (mindscape: number, stats: TagMapNodeEntries = []) =>
    squad([{ key, mindscape, stats }], [], 'nonCrit').formula(key, 'm6_dmg')

  it('deals no DMG below M6', () => {
    expect(missile(5)).toBe(0)
  })

  it('deals 200% ATK, scaled like her Fire Ultimate hit', () => {
    const s = squad([{ key, mindscape: 6 }], [], 'nonCrit')
    // Ultimate at level 15 (11 + M3 + M5): 1936.5% + 14 × 176.1% = 4401.9%
    // (HakushinData c89ce79, character/1571.json)
    expect(
      s.formula(key, 'm6_dmg') /
        s.formula(key, 'UltimateDoctrineOfSuperiorFirepower_0:standardDmg')
    ).toBeCloseTo(2 / 44.019)
  })

  it('takes Fire and Ultimate DMG Bonus, and not EX Special Attack DMG Bonus', () => {
    const { dmg_ } = ownBuff.combat
    const base = missile(6)
    expect(base).toBeGreaterThan(0)
    expect(missile(6, dmg_.addWithDmgType('ult', 0.5))).toBeCloseTo(base * 1.5)
    expect(missile(6, [dmg_.fire.add(0.5)])).toBeCloseTo(base * 1.5)
    expect(missile(6, [dmg_.ice.add(0.5)])).toBeCloseTo(base)
    expect(missile(6, dmg_.addWithDmgType('exSpecial', 0.5))).toBeCloseTo(base)
  })
})
