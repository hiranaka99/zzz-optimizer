import { detach, read } from '@genshin-optimizer/pando/engine'
import {
  type AttributeAnomalyKey,
  type AttributeKey,
  allAttributeKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { beforeAll, describe, expect, it } from 'vitest'
import { toTag, validateFormulaRef } from '../..'
import {
  enemy,
  enemyDebuff,
  own,
  ownBuff,
  type TagMapNodeEntries,
} from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'Yuzuha'

// Stored as 1 to 8. 0 is unset.
const choices = [
  'physical',
  'fire',
  'ice',
  'frost',
  'electric',
  'ether',
  'wind',
  'lumiflux',
] as const
type Choice = (typeof choices)[number]

const hits = [
  'BasicAttackSugarburstSparkles_0',
  'BasicAttackSugarburstSparklesMax_0',
] as const

type Setup = {
  /** Yuzuha's squad, herself included */
  members?: readonly CharacterKey[]
  basic?: number
  stats?: TagMapNodeEntries
  extra?: TagMapNodeEntries
}

function yuzuha(
  choice: Choice | undefined,
  { members = [key], basic = 11, stats = [], extra = [] }: Setup = {}
) {
  return squad(
    members.map(
      (member): SquadMember =>
        member === key
          ? {
              key,
              skills: { basic },
              stats,
              conds: choice ? { flavorMatch: choices.indexOf(choice) + 1 } : {},
            }
          : { key: member }
    ),
    extra
  )
}

/** Both hits' DMG or buildup with `setup`, relative to without it */
function ratios(
  choice: Choice | undefined,
  setup: Setup,
  dim: 'standardDmg' | 'anomBuildup' = 'standardDmg'
) {
  const { members } = setup
  const plain = yuzuha(choice, { members })
  const changed = yuzuha(choice, setup)
  return hits.map(
    (hit) =>
      changed.formula(key, `${hit}:${dim}`) /
      plain.formula(key, `${hit}:${dim}`)
  )
}

function expectBoth(values: number[], expected: number, message: string) {
  expect(values).toHaveLength(2)
  for (const value of values) expect(value, message).toBeCloseTo(expected, 6)
}

const dmgBonus = (attribute: AttributeKey): Setup => ({
  stats: [ownBuff.combat.dmg_[attribute].add(0.5)],
})
const resReduction = (attribute: AttributeKey): Setup => ({
  extra: [enemyDebuff.common.resRed_[attribute].add(0.2)],
})
const buildupBonus = (attribute: AttributeKey): Setup => ({
  stats: [ownBuff.combat.anomBuildup_[attribute].add(0.4)],
})

// "changing the attribute of Basic Attack: Sugarburst Sparkles and Basic Attack:
// Sugarburst Sparkles - Max against that enemy to match that of the character
// who triggered Flavor Match":
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1411.json#L967
it.each([
  [undefined, 'physical', 'fire'],
  ['physical', 'physical', 'fire'],
  ['fire', 'fire', 'physical'],
  ['electric', 'electric', 'physical'],
] as const)(
  'with Flavor Match %s, both Sugarburst Sparkles hits take the %s DMG Bonus',
  (choice, matched, other) => {
    expectBoth(ratios(choice, dmgBonus(matched)), 1.5, matched)
    expectBoth(ratios(choice, dmgBonus(other)), 1, other)
  }
)

it.each([
  [undefined, 'physical', 'fire'],
  // `squad` starts from 10% Fire RES
  ['fire', 'fire', 'physical'],
  ['electric', 'electric', 'physical'],
] as const)(
  'with Flavor Match %s, both hits meet the enemy’s %s RES',
  (choice, matched, other) => {
    expectBoth(
      ratios(choice, resReduction(matched)),
      matched === 'fire' ? 1.1 / 0.9 : 1.2,
      matched
    )
    expectBoth(ratios(choice, resReduction(other)), 1, other)
  }
)

// Anomaly Buildup Rate +7% + 1.5% × Basic level, on both hits:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1411.json#L282-L287
it.each([undefined, ...choices])(
  'with Flavor Match %s, both hits keep the Basic Attack Anomaly Buildup Rate bonus',
  (choice) => {
    for (const [basic, bonus] of [
      [1, 0.085],
      [11, 0.235],
      [12, 0.25],
    ] as const) {
      const s = yuzuha(choice, { basic })
      const mastery = s.final(key, 'anomMas') / 100
      // 3.4 stats/Data/Characters/Yuzuha.json, AttributeInfliction
      const raw = [17.66, 120]
      expectBoth(
        hits.map(
          (hit, i) =>
            s.formula(key, `${hit}:anomBuildup`) / ((raw[i] / 100) * mastery)
        ),
        1 + bonus,
        `Basic ${basic}`
      )
    }
  }
)

it.each([
  [undefined, 'physical', 'fire'],
  ['fire', 'fire', 'physical'],
  ['electric', 'electric', 'physical'],
] as const)(
  'with Flavor Match %s, both hits build up %s Anomaly',
  (choice, matched, other) => {
    expectBoth(
      ratios(choice, buildupBonus(matched), 'anomBuildup'),
      1.635 / 1.235,
      matched
    )
    expectBoth(ratios(choice, buildupBonus(other), 'anomBuildup'), 1, other)
    const buildupRes = (attribute: AttributeKey): Setup => ({
      extra: [enemy.common.anomBuildupRes_[attribute].add(0.25)],
    })
    expectBoth(
      ratios(choice, buildupRes(matched), 'anomBuildup'),
      0.75,
      `${matched} RES`
    )
    expectBoth(
      ratios(choice, buildupRes(other), 'anomBuildup'),
      1,
      `${other} RES`
    )
  }
)

/** Expects only `attribute`'s bonuses to reach both hits, or nobody's */
function expectAttribute(
  choice: Choice,
  attribute: AttributeAnomalyKey | undefined,
  members?: readonly CharacterKey[]
) {
  for (const other of allAttributeKeys) {
    // No DMG Bonus is specific to Lumiflux, see remielleFlux.ts
    if (other === 'lumiflux') continue
    const matched = other === attribute
    expectBoth(
      ratios(choice, { members, ...dmgBonus(other) }),
      matched ? 1.5 : 1,
      `${other} DMG Bonus`
    )
    expectBoth(
      ratios(choice, { members, ...resReduction(other) }),
      !matched ? 1 : other === 'fire' ? 1.1 / 0.9 : 1.2,
      `${other} RES`
    )
    expectBoth(
      ratios(choice, { members, ...buildupBonus(other) }, 'anomBuildup'),
      matched ? 1.635 / 1.235 : 1,
      `${other} buildup`
    )
  }
}

it.each(['physical', 'fire', 'ice', 'electric', 'ether', 'wind'] as const)(
  'follows %s alone',
  (choice) => {
    expectAttribute(choice, choice)
  }
)

// Frost deals Ice DMG
it('follows Ice for Frost', () => {
  expectAttribute('frost', 'ice')
})

// 3.4 stats/Data/Characters attributes
it.each([
  [['Yuzuha', 'Remielle', 'Soldier11'], 'fire'],
  [['Yuzuha', 'Soldier11', 'Remielle'], 'physical'],
  [['Anby', 'Yuzuha', 'Remielle'], 'electric'],
  [['Remielle', 'Miyabi', 'Yuzuha'], 'ice'],
  [['Remielle', 'Yuzuha'], 'physical'],
] as const)(
  'follows the member after Remielle in %j for Lumiflux: %s',
  (members, attribute) => {
    expectAttribute('lumiflux', attribute, members)
  }
)

it('takes no attribute’s bonus for Lumiflux without Remielle', () => {
  for (const members of [['Yuzuha'], ['Yuzuha', 'Soldier11']] as const) {
    expectAttribute('lumiflux', undefined, members)
    const s = yuzuha('lumiflux', { members })
    for (const hit of hits)
      expect(s.formula(key, `${hit}:standardDmg`)).toBeGreaterThan(0)
  }
})

// Remielle's next member is Soldier 11, so Lumiflux is Fire here
const lopsided: Setup = {
  members: [key, 'Remielle', 'Soldier11'],
  stats: [
    ownBuff.combat.dmg_.fire.add(0.5),
    ownBuff.combat.dmg_.electric.add(0.25),
    ownBuff.combat.anomBuildup_.fire.add(0.4),
    ownBuff.combat.anomBuildup_.electric.add(0.2),
  ],
}

it.each([undefined, ...choices])(
  'with Flavor Match %s, lists each hit once and scores its saved target the same in the solver',
  (choice) => {
    const s = yuzuha(choice, lopsided)
    const view = s.calc.withTag({ src: key, dst: key })
    const listing = view.listFormulas(own.listing.formulas)
    for (const name of hits) {
      const listed = listing.filter(({ tag }) => tag.name === name)
      expect(listed.map(({ tag }) => tag.q)).toEqual([
        'standardDmg',
        'dazeBuildup',
        'anomBuildup',
      ])
      for (const target of listed) {
        const dim = target.tag.q!
        const ref = { sheet: key, name, dim }
        const saved = validateFormulaRef(JSON.parse(JSON.stringify(ref)))
        expect(saved).toEqual(ref)
        const tag = toTag(saved)!
        const value = view.compute(target).val
        // Neither hit deals Daze
        if (dim !== 'dazeBuildup')
          expect(value, `${name} ${dim}`).toBeGreaterThan(0)
        expect(view.compute(read(tag)).val).toBeCloseTo(value, 6)
        // How the solver reads a target
        const [optimized] = detach(
          [read({ ...tag, src: key })],
          s.calc,
          () => undefined
        )
        expect(s.calc.compute(optimized).val).toBeCloseTo(value, 6)
      }
    }
  }
)

describe('other hits, stats and buffs', () => {
  const others = (choice: Choice | undefined) => {
    const { calc } = yuzuha(choice, lopsided)
    return lopsided.members!.flatMap((member) => {
      const view = calc.withTag({ src: member, dst: member })
      return [own.listing.formulas, own.listing.buffs].flatMap((listing) =>
        view
          .listFormulas(listing)
          .filter(({ tag }) => !hits.some((hit) => hit === tag.name))
          .map((target) => [
            member,
            target.tag.name,
            target.tag.q,
            view.compute(target).val,
          ])
      )
    })
  }
  // Listing a whole squad is slow, so do it once per test
  let plain: ReturnType<typeof others>
  beforeAll(() => {
    plain = others(undefined)
  })

  it.each(choices)('stay the same with Flavor Match %s', (choice) => {
    expect(plain.length).toBeGreaterThan(50)
    expect(others(choice)).toEqual(plain)
  })
})
