import { validateFormulaRef } from '../../savedTarget'
import { formulas } from '../testFormulas'
import {
  conditionalEntries,
  enemy,
  own,
  ownBuff,
  type TagMapNodeEntries,
} from '../util'
import { squad } from './testSquad'

const key = 'Corin' as const
type Formula = keyof (typeof formulas)[typeof key] & string

/**
 * The hits with a chainsaw detonation. `mult` is the DMG Multiplier at skill
 * level 15 and `slash` the part of it that the Core Passive covers. Which skill
 * of the Dodge Counter and Quick Assist is the slash is unverified (#466). The
 * Assist Follow-Up's split is unknown, so the Core Passive covers all of it.
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1061.json#L625-L667
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1061.json#L801-L823
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1061.json#L963-L985
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1061.json#L1261-L1303
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1061.json#L1441-L1463
 */
const detonations = [
  {
    hit: 'DodgeCounterNope_0:standardDmg',
    type: 'dodgeCounter',
    mult: 6.184,
    slash: 3.092,
  },
  {
    hit: 'SpecialAttackCleanSweep_2:standardDmg',
    type: 'special',
    mult: 0.572,
    slash: 0,
  },
  {
    hit: 'EXSpecialAttackSkirtAlert_2:standardDmg',
    type: 'exSpecial',
    mult: 7.847,
    slash: 0,
  },
  {
    hit: 'QuickAssistEmergencyMeasures_0:standardDmg',
    type: 'quickAssist',
    mult: 4.894,
    slash: 1.897,
  },
  {
    hit: 'AssistFollowUpQuickSweep_0:standardDmg',
    type: 'assistFollowUp',
    mult: 12.447,
    slash: 12.447,
  },
] as const

const { dmg_ } = ownBuff.combat

type Setup = {
  mindscape?: number
  conds?: Record<string, number>
  stats?: TagMapNodeEntries
  extra?: TagMapNodeEntries
}

/**
 * Corin with skill levels of 15 at Mindscapes 5 and 6, 200 more ATK in combat
 * than initially, and a Physical teammate for her Additional Ability. The enemy
 * has no DEF and no Physical RES, so without DMG Bonuses a hit deals its Base
 * DMG.
 */
const build = (
  charge: number,
  { mindscape = 6, conds = {}, stats = [], extra = [] }: Setup = {}
) =>
  squad(
    [
      {
        key,
        mindscape,
        conds: { charge, ...conds },
        stats: [ownBuff.combat.atk.add(200), ...stats],
      },
      { key: 'Billy' },
    ],
    [enemy.common.def.add(-953), ...extra],
    'nonCrit'
  )

/** A hit's DMG as a share of Corin's in-combat ATK */
const dmg = (hit: Formula, charge: number, setup?: Setup) => {
  const corin = build(charge, setup)
  const atk = corin.final(key, 'atk')
  expect(atk).toBeCloseTo(corin.initial(key, 'atk') + 200, 6)
  return corin.formula(key, hit) / atk
}

/** What 40 Charge add to a hit, as a share of in-combat ATK */
const added = (hit: Formula, setup?: Setup) =>
  dmg(hit, 40, setup) - dmg(hit, 0, setup)

/** The tags of the direct DMG targets that the sheet lists */
const listedDmg = (mindscape: number) =>
  build(40, { mindscape })
    .calc.withTag({ src: key, dst: key })
    .listFormulas(own.listing.formulas)
    .map(({ tag }) => tag)
    .filter(({ q }) => q === 'standardDmg')

// Mindscape 6: a chainsaw detonation "consumes all stacks of Charge. Each stack
// consumed causes the attack to deal an additional 3% of ATK as DMG."
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1061.json#L1738
// The game adds in-combat ATK to the Base DMG of the detonations:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/CorinAbility/Corin_Talent_04.json#L105-L168
describe("Corin M6's Charge DMG", () => {
  // In these skills the Core Passive's 37.5% covers the slashes, not the
  // detonations:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/CorinAbility/Corin_UniqueSkill.json#L24-L80
  it.each(detonations)(
    'raises the Base DMG of $hit by 3% of in-combat ATK per Charge, outside the Core Passive',
    ({ hit, mult, slash }) => {
      const base = mult + 0.375 * slash
      expect(dmg(hit, 0)).toBeCloseTo(base, 6)
      expect(dmg(hit, 1)).toBeCloseTo(base + 0.03, 6)
      expect(dmg(hit, 40)).toBeCloseTo(base + 1.2, 6)
      expect(dmg(hit, 40, { mindscape: 5 })).toBeCloseTo(base, 6)
    }
  )

  it.each(detonations)(
    'takes the Physical attribute and damage type of $hit',
    ({ hit, type }) => {
      const buffed = (...stats: TagMapNodeEntries) => added(hit, { stats })
      expect(buffed(dmg_.physical.add(0.5))).toBeCloseTo(1.8, 6)
      expect(buffed(dmg_.fire.add(0.5))).toBeCloseTo(1.2, 6)
      expect(buffed(...dmg_.addWithDmgType(type, 0.5))).toBeCloseTo(1.8, 6)
      const otherTypes = detonations.filter((other) => other.type !== type)
      expect(
        buffed(
          ...otherTypes.flatMap(({ type }) => dmg_.addWithDmgType(type, 0.5))
        )
      ).toBeCloseTo(1.2, 6)
    }
  )

  it.each(detonations)(
    "takes Physical RES and Mindscape 2's RES reduction on $hit",
    ({ hit }) => {
      const conds = { exSpecial_chain_ult_hits: 20 }
      const extra = [enemy.common.res_.physical.add(0.2)]
      expect(added(hit, { conds })).toBeCloseTo(1.32, 6)
      expect(added(hit, { extra })).toBeCloseTo(0.96, 6)
      expect(added(hit, { conds, extra })).toBeCloseTo(1.08, 6)
    }
  )

  it.each(detonations)(
    'takes the Mindscape 1 and Additional Ability bonuses once on $hit',
    ({ hit }) => {
      const m1 = { chain_ult_hit: 1 }
      const stunned = [conditionalEntries('enemy', key, null)('isStunned', 1)]
      expect(added(hit, { conds: m1 })).toBeCloseTo(1.2 * 1.12, 6)
      // A Stunned enemy takes x1.5 DMG here
      expect(added(hit, { extra: stunned })).toBeCloseTo(1.2 * 1.35 * 1.5, 6)
      expect(added(hit, { conds: m1, extra: stunned })).toBeCloseTo(
        1.2 * 1.47 * 1.5,
        6
      )
    }
  )

  it('changes no other hit, Daze or Anomaly Buildup', () => {
    const [none, full] = [build(0), build(40)]
    const withCharge = detonations.map(({ hit }): string => hit)
    const others = (Object.keys(formulas[key]) as Formula[]).filter(
      (name) => !withCharge.includes(name)
    )
    expect(others).toContain('EXSpecialAttackSkirtAlert_1:standardDmg')
    expect(others).toContain('EXSpecialAttackSkirtAlert_2:dazeBuildup')
    expect(others).toContain('ChainAttackSorry_0:standardDmg')
    for (const name of others)
      expect(full.formula(key, name), name).toBeCloseTo(
        none.formula(key, name),
        6
      )
  })
})

describe("Corin M6's former standalone target", () => {
  it.each([0, 5, 6])(
    'is not listed at Mindscape %i, and every DMG target has an attribute',
    (mindscape) => {
      const targets = listedDmg(mindscape)
      const names = targets.map(({ name }) => name)
      expect(names).toContain('EXSpecialAttackSkirtAlert_2')
      expect(names).not.toContain('m6_dmg')
      expect(targets.filter(({ attribute }) => !attribute)).toEqual([])
    }
  )

  it('is dropped from saved data', () => {
    const saved = (name: string) =>
      validateFormulaRef({ sheet: key, name, dim: 'standardDmg' })
    expect(saved('EXSpecialAttackSkirtAlert_2')).toBeDefined()
    expect(saved('m6_dmg')).toBeUndefined()
  })
})
