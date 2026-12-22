import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { own, ownBuff } from '../util'
import { expectEnhancedFlatDmg } from './testEnhancedAttacks'
import { type SquadMember, squad } from './testSquad'
import { anomalyMultipliers } from './util'

const key = 'Burnice'
const mixedFlame = [
  'BasicAttackMixedFlameBlend_0',
  'BasicAttackMixedFlameBlend_1',
]
const tossing = 'EXSpecialAttackIntenseHeatTossingMethod_0'
const tossingAbloom = 'exSpecialAbloomDmg'
const dimensions = ['anomBuildup', 'dazeBuildup', 'standardDmg']

const burnice = (
  build: Omit<SquadMember, 'key'> = {},
  mates: SquadMember[] = []
) => squad([{ key, conds: { abloom: 1 }, ...build }, ...mates])

const listedNames = (
  { calc }: ReturnType<typeof squad>,
  member: CharacterKey,
  listing: 'formulas' | 'buffs' = 'formulas'
) =>
  calc
    .withTag({ src: member, dst: member })
    .listFormulas(own.listing[listing])
    .map(({ tag }) => ({ name: tag.name, q: tag.q }))

// HakushinData c89ce79, character/1171.json:842-845 and 1192-1247
describe('Burnice Intense Heat Tossing Method', () => {
  it.each([0, 1, 6])(
    'is available with its Abloom only from Potential Lv. 1 (Lv. %i)',
    (potential) => {
      const result = burnice({ potential }, [{ key: 'Piper' }])
      const listed = listedNames(result, key)
      expect(
        listed
          .filter(({ name }) => name === tossing)
          .map(({ q }) => q)
          .sort()
      ).toEqual(potential ? dimensions : [])
      for (const q of dimensions) {
        const value = expect(result.formula(key, `${tossing}:${q}`), q)
        if (potential) value.toBeGreaterThan(0)
        else value.toBe(0)
      }
      for (const member of [key, 'Piper'] as const)
        expect(
          listedNames(result, member).filter(
            ({ name }) => name === tossingAbloom
          ),
          member
        ).toHaveLength(potential ? 1 : 0)
      const shares = listedNames(result, key, 'buffs').flatMap(({ name }) =>
        name?.startsWith('exSpecial_') ? [name] : []
      )
      expect(new Set(shares).size).toBe(potential ? 5 : 0)
    }
  )

  it('takes flat DMG once, and only when unlocked', () => {
    expectEnhancedFlatDmg(key, [tossing])
  })

  // Fire Kindling needs another Anomaly or Sons of Calydon Agent, and Piper is
  // both (3.4 char_Burnice_gen.json, ability)
  it('gains 65% Fire Anomaly Buildup from Fire Kindling, like the hits its text names', () => {
    const solo = burnice({ potential: 1 })
    const active = burnice({ potential: 1 }, [{ key: 'Piper' }])
    for (const hit of [
      tossing,
      ...mixedFlame,
      'EXSpecialAttackIntenseHeatStirringMethod_0',
    ])
      expect(
        active.formula(key, `${hit}:anomBuildup`) /
          solo.formula(key, `${hit}:anomBuildup`),
        hit
      ).toBeCloseTo(1.65)
  })

  // 300% ATK for every attribute, see `abloomShares` in Burnice.ts. The other
  // shares are 480%, 240%, 600% and 60% of the original Anomaly.
  it.each([
    ['Vivian', 'ether', 4.8],
    ['Grace', 'electric', 2.4],
    [key, 'fire', 6],
    ['Piper', 'physical', 3 / 7.13],
    ['Soukaku', 'ice', 0.6],
  ] as const)(
    'deals a 300%% ATK Abloom on %s’s %s Anomaly',
    (member, attribute, share) => {
      expect(share * anomalyMultipliers[attribute]).toBeCloseTo(3, 10)
      const mates = member === key ? [] : [{ key: member }]
      const result = burnice({ potential: 1 }, mates)
      const view = result.calc.withTag({ src: member, dst: member })
      const value = (name: string) =>
        view.compute(
          view
            .listFormulas(own.listing.formulas)
            .find(({ tag }) => tag.name === name)!
        ).val
      expect(value(tossingAbloom) / value('anomalyDmgInst')).toBeCloseTo(share)
    }
  )
})

// HakushinData c89ce79, character/1171.json:265-272
describe('Burnice Basic Attack: Mixed Flame Blend', () => {
  it.each([
    ['standardDmg', ownBuff.combat.dmg_],
    ['dazeBuildup', ownBuff.combat.dazeInc_],
    ['anomBuildup', ownBuff.combat.anomBuildup_],
  ] as const)(
    'gets Assist Attack bonuses to %s only from Potential Lv. 1, and Basic Attack bonuses always',
    (q, stat) => {
      for (const potential of [0, 1, 6]) {
        const base = burnice({ potential })
        const ratio = (type: 'assistSkill' | 'basicSkill') => {
          const stats = stat.addWithSkillType(type, 0.5)
          const buffed = burnice({ potential, stats })
          return (hit: string) =>
            buffed.formula(key, `${hit}:${q}`) /
            base.formula(key, `${hit}:${q}`)
        }
        // Potential Awakening adds DMG only above 1.8 initial Energy Regen
        for (const hit of mixedFlame) {
          expect(
            ratio('assistSkill')(hit),
            `${hit} Lv. ${potential}`
          ).toBeCloseTo(potential ? 1.5 : 1)
          expect(
            ratio('basicSkill')(hit),
            `${hit} Lv. ${potential}`
          ).toBeCloseTo(1.5)
        }
      }
    }
  )

  // 3.4 char_Burnice_gen.json, mindscapes.4: 30% CRIT Rate. Her own 5% CRIT Rate
  // and 50% CRIT DMG: libs/zzz/stats/Data/Characters/Burnice.json
  it.each([
    [0, 1],
    [1, (1 + 0.35 * 0.5) / (1 + 0.05 * 0.5)],
  ])(
    'at Potential Lv. %i gains ×%f DMG from Mindscape 4',
    (potential, ratio) => {
      const m3 = burnice({ potential, mindscape: 3 })
      const m4 = burnice({ potential, mindscape: 4 })
      for (const hit of mixedFlame)
        expect(
          m4.formula(key, `${hit}:standardDmg`) /
            m3.formula(key, `${hit}:standardDmg`),
          hit
        ).toBeCloseTo(ratio)
    }
  )
})
