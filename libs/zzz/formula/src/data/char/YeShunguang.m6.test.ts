import { validateFormulaRef } from '../../savedTarget'
import { formulas } from '../testFormulas'
import {
  conditionalEntries,
  enemy,
  enemyDebuff,
  own,
  ownBuff,
  type TagMapNodeEntries,
} from '../util'
import { squad } from './testSquad'

const key = 'YeShunguang' as const
type Formula = keyof (typeof formulas)[typeof key] & string

/**
 * The hit rows that Mindscape 6 raises. Each has a single skill, so neither is a
 * combined row. `mult` is the DMG Multiplier at skill level 15, and `defIgn` the
 * DEF that Mindscapes 1 and 2 ignore. Mindscape 2 covers Soaring Light and
 * Cleaving Heavens, but not Return to Dust.
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1431.json#L1616-L1637
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1431.json#L1886-L1907
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1431.json#L2676
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1431.json#L2682
 */
const raisedRows = [
  {
    hit: 'EXSpecialAttackEnlightenedMindReturnToDust_0:standardDmg',
    type: 'exSpecial',
    otherType: 'ult',
    mult: 26.395,
    defIgn: 0.2,
  },
  {
    hit: 'UltimateCleavingHeavens_0:standardDmg',
    type: 'ult',
    otherType: 'exSpecial',
    mult: 70.099,
    defIgn: 0.6,
  },
] as const

/**
 * DMG Bonus Multiplier: Core Passive +25% and Mindscape 1 +10%
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1431.json#L2656
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1431.json#L2676
 */
const dmgBonusMult = 1.35
/**
 * Veil Vulnerability against an enemy with a 150% Stun DMG Multiplier, which it
 * replaces whether or not the enemy is Stunned
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1431.json#L2656
 */
const veil = 1.5

const { dmg_ } = ownBuff.combat
const noDef = enemy.common.def.add(-953)
/** Leaves the enemy its 953 DEF */
const fullDef: TagMapNodeEntries = []
const stunned = conditionalEntries('enemy', key, null)('isStunned', 1)

/**
 * Ye Shunguang with 200 more ATK in combat than initially. Skill levels are 15
 * at Mindscapes 5 and 6.
 */
const build = (
  mindscape: number,
  stats: TagMapNodeEntries = [],
  extra: TagMapNodeEntries = [noDef]
) =>
  squad(
    [{ key, mindscape, stats: [ownBuff.combat.atk.add(200), ...stats] }],
    extra,
    'nonCrit'
  )

/** A hit's DMG as a share of Ye Shunguang's in-combat ATK */
const dmg = (hit: Formula, ...setup: Parameters<typeof build>) => {
  const view = build(...setup)
  const atk = view.final(key, 'atk')
  expect(atk).toBeCloseTo(view.initial(key, 'atk') + 200, 6)
  return view.formula(key, hit) / atk
}

/** What Mindscape 6 adds to a hit, as a share of in-combat ATK */
const added = (
  hit: Formula,
  stats?: TagMapNodeEntries,
  extra?: TagMapNodeEntries
) => dmg(hit, 6, stats, extra) - dmg(hit, 5, stats, extra)

// Mindscape 6: "The last hit of Enlightened Mind - Return to Dust and Ultimate:
// Cleaving Heavens deal 1,500% of ATK as additional Physical DMG."
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1431.json#L2706
// The game adds in-combat ATK to the attack data of those two hits:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Zhenzhen_Talent_04.json#L100-L141
describe("Ye Shunguang M6's additional DMG", () => {
  it.each(raisedRows)(
    'raises the Base DMG of $hit by 1,500% of in-combat ATK',
    ({ hit, mult }) => {
      expect(dmg(hit, 5)).toBeCloseTo(mult * dmgBonusMult * veil, 6)
      expect(dmg(hit, 6)).toBeCloseTo((mult + 15) * dmgBonusMult * veil, 6)
    }
  )

  it.each(raisedRows)(
    'takes the Physical attribute and damage type of $hit',
    ({ hit, type, otherType }) => {
      const bonus = (...stats: TagMapNodeEntries) =>
        added(hit, stats) / (15 * veil)
      expect(bonus(dmg_.physical.add(0.5))).toBeCloseTo(1.85, 6)
      expect(bonus(...dmg_.addWithDmgType(type, 0.5))).toBeCloseTo(1.85, 6)
      expect(
        bonus(dmg_.ether.add(0.5), ...dmg_.addWithDmgType(otherType, 0.5))
      ).toBeCloseTo(dmgBonusMult, 6)
    }
  )

  it.each(raisedRows)(
    'takes the same Veil Vulnerability as $hit',
    ({ hit }) => {
      const base = 15 * dmgBonusMult
      expect(added(hit, [], [noDef])).toBeCloseTo(base * 1.5, 6)
      expect(added(hit, [], [noDef, stunned])).toBeCloseTo(base * 1.5, 6)
      expect(dmg(hit, 6, [], [noDef, stunned])).toBeCloseTo(dmg(hit, 6), 6)
      // Mindscape 4 raises the cap to +200%
      // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1431.json#L2694
      const stun = (mult: number) => enemyDebuff.common.stun_.add(mult - 1.5)
      expect(added(hit, [], [noDef, stun(3)])).toBeCloseTo(base * 3, 6)
      expect(added(hit, [], [noDef, stun(3), stunned])).toBeCloseTo(base * 3, 6)
      expect(added(hit, [], [noDef, stun(3.5)])).toBeCloseTo(base * 3, 6)
    }
  )

  it.each(raisedRows)('ignores the same DEF as $hit', ({ hit, defIgn }) => {
    // The enemy has 953 DEF, and a level 60 attacker's level coefficient is 794
    const defMult = 794 / (794 + 953 * (1 - defIgn))
    expect(added(hit, [], fullDef) / added(hit)).toBeCloseTo(defMult, 6)
    expect(dmg(hit, 6, [], fullDef) / dmg(hit, 6)).toBeCloseTo(defMult, 6)
  })

  it('changes no other hit, Daze or Anomaly Buildup', () => {
    const [m5, m6] = [build(5), build(6)]
    const raised = raisedRows.map(({ hit }): string => hit)
    const others = (Object.keys(formulas[key]) as Formula[]).filter(
      (name) => !raised.includes(name)
    )
    for (const name of [
      'EXSpecialAttackEnlightenedMindSoaringLight_0:standardDmg',
      'EXSpecialAttackEnlightenedMindSoaringLight_1:standardDmg',
      'UltimateChasingStorms_0:standardDmg',
      'UltimateCleavingHeavens_0:dazeBuildup',
      'UltimateCleavingHeavens_0:anomBuildup',
    ] satisfies Formula[]) {
      expect(others).toContain(name)
      expect(m5.formula(key, name), name).toBeGreaterThan(0)
    }
    for (const name of others)
      expect(m6.formula(key, name), name).toBeCloseTo(m5.formula(key, name), 6)
  })

  // Skill level 11, without the DMG Bonus of Mindscape 1
  it.each([
    [raisedRows[0].hit, 22.171],
    [raisedRows[1].hit, 58.883],
  ])('adds nothing to %s at Mindscape 0', (hit, mult) => {
    expect(dmg(hit, 0)).toBeCloseTo(mult * 1.25 * veil, 6)
  })
})

describe("Ye Shunguang M6's former standalone target", () => {
  it.each([0, 5, 6])(
    'is not listed at Mindscape %i, and every DMG target has an attribute',
    (mindscape) => {
      const targets = build(mindscape)
        .calc.withTag({ src: key, dst: key })
        .listFormulas(own.listing.formulas)
        .map(({ tag }) => tag)
        .filter(({ q }) => q === 'standardDmg')
      const names = targets.map(({ name }) => name)
      expect(names).toContain('UltimateCleavingHeavens_0')
      expect(names).not.toContain('m6_dmg')
      expect(targets.filter(({ attribute }) => !attribute)).toEqual([])
    }
  )

  it('is dropped from saved data', () => {
    const saved = (name: string) =>
      validateFormulaRef({ sheet: key, name, dim: 'standardDmg' })
    expect(saved('UltimateCleavingHeavens_0')).toBeDefined()
    expect(saved('m6_dmg')).toBeUndefined()
  })
})
