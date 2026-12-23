import { validateFormulaRef } from '../../savedTarget'
import { formulas } from '../testFormulas'
import { enemy, own, ownBuff, type TagMapNodeEntries } from '../util'
import { type CritMode, type SquadMember, squad } from './testSquad'

const key = 'Ben' as const
type Formula = keyof (typeof formulas)[typeof key] & string

const special = 'SpecialAttackFiscalFist_1:standardDmg'
const exSpecial = 'EXSpecialAttackCashflowCounter_2:standardDmg'
/**
 * The Block Counters, with their DMG Multiplier at skill levels 11 and 13.
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1121.json#L633
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1121.json#L769
 */
const blockCounters = [
  {
    hit: special,
    attribute: 'physical',
    otherAttribute: 'fire',
    type: 'special',
    otherType: 'exSpecial',
    mult: { 11: 4.464, 13: 4.89 },
  },
  {
    hit: exSpecial,
    attribute: 'fire',
    otherAttribute: 'physical',
    type: 'exSpecial',
    otherType: 'special',
    mult: { 11: 9.555, 13: 10.465 },
  },
] as const

const { dmg_ } = ownBuff.combat

/**
 * Ben against an enemy with no DEF and no RES, so without DMG Bonuses a hit
 * deals its Base DMG
 */
const build = (
  mindscape: number,
  stats: TagMapNodeEntries = [],
  {
    conds,
    extra = [],
    critMode = 'nonCrit',
  }: Pick<SquadMember, 'conds'> & {
    extra?: TagMapNodeEntries
    critMode?: CritMode
  } = {}
) =>
  squad(
    [{ key, mindscape, stats, conds }],
    [enemy.common.def.add(-953), enemy.common.res_.fire.add(-0.1), ...extra],
    critMode
  )

/** The tags of the direct DMG targets that the sheet lists */
const listedDmg = (mindscape: number) =>
  build(mindscape)
    .calc.withTag({ src: key, dst: key })
    .listFormulas(own.listing.formulas)
    .map(({ tag }) => tag)
    .filter(({ q }) => q === 'standardDmg')

// Mindscape 2: "When successfully triggering a Block Counter during Ben's
// Special Attack or EX Special Attack, inflict an additional 300% of Ben's DEF
// as DMG."
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1121.json#L1533
// The game adds in-combat DEF to the Base DMG of both Block Counters:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/BenAbility/Ben_Talent_02.json#L12-L42
// These tests pin the stated 300%. Whether the EX Block Counter gets 450% in
// game is unverified (#466).
describe("Ben M2's Block Counter DMG", () => {
  it.each(blockCounters)(
    'raises the Base DMG of $hit by 3 × in-combat DEF',
    ({ hit, mult }) => {
      const stats = [ownBuff.combat.def.add(200)]
      const [m1, m2] = [build(1, stats), build(2, stats)]
      const [atk, def] = [m2.final(key, 'atk'), m2.final(key, 'def')]
      expect(def).toBeCloseTo(m2.initial(key, 'def') + 200, 6)
      expect(m1.formula(key, hit)).toBeCloseTo(mult[11] * atk, 4)
      expect(m2.formula(key, hit)).toBeCloseTo(mult[11] * atk + 3 * def, 4)
    }
  )

  it.each(blockCounters)(
    'takes the attribute, damage type and RES of $hit',
    ({ hit, attribute, otherAttribute, type, otherType }) => {
      /** What Mindscape 2 adds to the hit, as a share of DEF */
      const added = (
        stats: TagMapNodeEntries = [],
        extra: TagMapNodeEntries = []
      ) => {
        const [m1, m2] = [
          build(1, stats, { extra }),
          build(2, stats, { extra }),
        ]
        return (
          (m2.formula(key, hit) - m1.formula(key, hit)) / m2.final(key, 'def')
        )
      }
      const res = (attr: 'physical' | 'fire') => [
        enemy.common.res_[attr].add(0.2),
      ]
      expect(added()).toBeCloseTo(3, 6)
      expect(added([dmg_[attribute].add(0.5)])).toBeCloseTo(4.5, 6)
      expect(added([dmg_[otherAttribute].add(0.5)])).toBeCloseTo(3, 6)
      expect(added(dmg_.addWithDmgType(type, 0.5))).toBeCloseTo(4.5, 6)
      expect(added(dmg_.addWithDmgType(otherType, 0.5))).toBeCloseTo(3, 6)
      expect(added([], res(attribute))).toBeCloseTo(2.4, 6)
      expect(added([], res(otherAttribute))).toBeCloseTo(3, 6)
    }
  )

  it.each(blockCounters)(
    'scales all of $hit with its own attribute only',
    ({ hit, attribute, otherAttribute }) => {
      const dmg = (stats?: TagMapNodeEntries) =>
        build(2, stats).formula(key, hit)
      expect(dmg([dmg_[attribute].add(0.5)]) / dmg()).toBeCloseTo(1.5, 6)
      expect(dmg([dmg_[otherAttribute].add(0.5)]) / dmg()).toBeCloseTo(1, 6)
    }
  )

  it.each(blockCounters)('scales $hit with CRIT', ({ hit }) => {
    const crit = build(2, [], { critMode: 'crit' })
    const critDmg = crit.final(key, 'crit_dmg_')
    expect(critDmg).toBeGreaterThan(0)
    expect(crit.formula(key, hit) / build(2).formula(key, hit)).toBeCloseTo(
      1 + critDmg,
      6
    )
  })

  // Mindscape 4's 30%:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1121.json#L1545
  // The game applies it to the same hits:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/BenAbility/Ben_BlockManager.json#L134-L158
  it.each(blockCounters)(
    "gains Mindscape 4's 30% DMG Bonus on $hit",
    ({ hit, mult }) => {
      const off = build(4)
      const on = build(4, [], { conds: { enemyBlocked: 1 } })
      const base = mult[13] * on.final(key, 'atk') + 3 * on.final(key, 'def')
      expect(off.formula(key, hit)).toBeCloseTo(base, 4)
      expect(on.formula(key, hit)).toBeCloseTo(base * 1.3, 4)
    }
  )

  it('changes no other hit, Daze or Anomaly Buildup', () => {
    const [m1, m2] = [build(1), build(2)]
    const others = (Object.keys(formulas[key]) as Formula[]).filter(
      (name) => name !== special && name !== exSpecial
    )
    expect(others).toContain('EXSpecialAttackCashflowCounter_2:dazeBuildup')
    expect(others).toContain('EXSpecialAttackCashflowCounter_3:standardDmg')
    for (const name of others)
      expect(m2.formula(key, name), name).toBeCloseTo(m1.formula(key, name), 6)
  })
})

describe("Ben M2's former standalone target", () => {
  it.each([0, 1, 2, 6])(
    'is not listed at Mindscape %i, and every DMG target has an attribute',
    (mindscape) => {
      const targets = listedDmg(mindscape)
      const names = targets.map(({ name }) => name)
      expect(names).toContain('SpecialAttackFiscalFist_1')
      expect(names).not.toContain('m2_dmg')
      expect(targets.filter(({ attribute }) => !attribute)).toEqual([])
    }
  )

  it('is dropped from saved data', () => {
    const saved = (name: string) =>
      validateFormulaRef({ sheet: key, name, dim: 'standardDmg' })
    expect(saved('SpecialAttackFiscalFist_1')).toBeDefined()
    expect(saved('m2_dmg')).toBeUndefined()
  })
})

// Block Counter is one of the skill's four DMG rows:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1121.json#L714-L819
it.each([0, 1, 2, 3])(
  'treats EX Special Attack: Cashflow Counter hit %i as EX Special only',
  (index) => {
    const hit = `EXSpecialAttackCashflowCounter_${index}:standardDmg` as Formula
    const dmg = (stats?: TagMapNodeEntries) => build(0, stats).formula(key, hit)
    expect(dmg(dmg_.addWithDmgType('exSpecial', 0.5)) / dmg()).toBeCloseTo(
      1.5,
      6
    )
    expect(dmg(dmg_.addWithDmgType('special', 0.5)) / dmg()).toBeCloseTo(1, 6)
  }
)
