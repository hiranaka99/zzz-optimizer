import { own, ownBuff } from '../util'
import {
  expectEnhancedFlatDmg,
  expectExistingResultsUnchanged,
} from './testEnhancedAttacks'
import { squad } from './testSquad'

const key = 'Rina'
const cleanup = [
  'BasicAttackMorningCleanup_0',
  'BasicAttackMorningCleanup_1',
  'BasicAttackMorningCleanup_2',
  'BasicAttackMidnightCleanup_0',
]
const dimensions = ['standardDmg', 'dazeBuildup', 'anomBuildup']

// 3.4 HakushinData c89ce79, character/1211.json:270–278, 1654–1714.
it('lists each Morning stage and its Midnight replacement once from Potential Lv. 1', () => {
  for (const potential of [0, 1, 6]) {
    const rina = squad([{ key, potential }])
    const listed = rina.calc
      .withTag({ src: key, dst: key })
      .listFormulas(own.listing.formulas)
      .filter(({ tag }) => tag.name?.includes('Cleanup'))
    for (const q of dimensions) {
      expect(
        listed.filter(({ tag }) => tag.q === q).map(({ tag }) => tag.name),
        q
      ).toEqual(potential ? cleanup : [])
      if (!potential)
        for (const hit of cleanup)
          expect(rina.formula(key, `${hit}:${q}`), hit).toBe(0)
    }
  }
})

// 3.4 HakushinData c89ce79, character/1211.json:552–767, 1586–1603.
// Effective Basic Attack Lv. 1 and 12, including both +2 Mindscapes.
it.each([
  { basic: 1, mindscape: 0, morning: 0.525, midnight: 2.1 },
  { basic: 12, mindscape: 0, morning: 1.053, midnight: 4.201 },
  { basic: 10, mindscape: 3, morning: 1.053, midnight: 4.201 },
  { basic: 8, mindscape: 5, morning: 1.053, midnight: 4.201 },
])(
  'uses one full DMG Multiplier and zero buildup at Basic Lv. $basic M$mindscape',
  ({ basic, mindscape, morning, midnight }) => {
    for (const potential of [1, 6]) {
      for (const special of [1, 11]) {
        // Remove DEF and CRIT so each target deals its Base DMG.
        const rina = squad(
          [
            {
              key,
              potential,
              mindscape,
              skills: { basic, special },
              stats: [ownBuff.combat.defIgn_.add(1)],
            },
          ],
          [],
          'nonCrit'
        )
        const atk = rina.final(key, 'atk')
        for (const hit of cleanup) {
          const multiplier = hit.includes('Midnight') ? midnight : morning
          expect(rina.formula(key, `${hit}:standardDmg`), hit).toBeCloseTo(
            atk * multiplier
          )
          expect(rina.formula(key, `${hit}:dazeBuildup`), hit).toBe(0)
          expect(rina.formula(key, `${hit}:anomBuildup`), hit).toBe(0)
        }
      }
    }
  }
)

it('applies flat DMG once only when Cleanup is unlocked', () => {
  expectEnhancedFlatDmg(key, cleanup)
})

it('keeps existing targets unchanged when Cleanup unlocks', () => {
  const base = squad([{ key }])
  const enhanced = squad([{ key, potential: 1 }])
  expectExistingResultsUnchanged(key, base, enhanced, cleanup)
})

// ZZZ Analytics 3.4 logs A–C in hiranaka99/zzz-optimizer#78, IDs 1211023–25 and 1211027.
it('scales with ATK, Basic Attack bonuses and the matching attribute bonus', () => {
  const member = { key, potential: 1 } as const
  const base = squad([member])
  const atk = squad([{ ...member, stats: [ownBuff.combat.atk.add(500)] }])
  const atkRatio = atk.final(key, 'atk') / base.final(key, 'atk')
  const physical = squad([
    { ...member, stats: [ownBuff.combat.dmg_.physical.add(0.5)] },
  ])
  const electric = squad([
    { ...member, stats: [ownBuff.combat.dmg_.electric.add(0.5)] },
  ])
  const basic = squad([
    { ...member, stats: ownBuff.combat.dmg_.addWithDmgType('basic', 0.5) },
  ])
  for (const [index, hit] of cleanup.entries()) {
    const target = `${hit}:standardDmg`
    const dmg = base.formula(key, target)
    expect(dmg, hit).toBeGreaterThan(0)
    expect(atk.formula(key, target), hit).toBeCloseTo(dmg * atkRatio)
    expect(physical.formula(key, target), hit).toBeCloseTo(
      dmg * (index < 2 ? 1.5 : 1)
    )
    expect(electric.formula(key, target), hit).toBeCloseTo(
      dmg * (index < 2 ? 1 : 1.5)
    )
    expect(basic.formula(key, target), hit).toBeCloseTo(dmg * 1.5)
  }
})
