import type { formulas } from '../testFormulas'
import { ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Seed'
type Hit = keyof (typeof formulas)[typeof key] & string

/** Seed alone, without the Additional Ability */
const seed = (mindscape: number, energy_consumed = 0) =>
  squad(
    [
      {
        key,
        mindscape,
        conds: { energy_consumed },
        // An existing DMG Bonus, which the Mindscape 2 one adds to
        stats: [ownBuff.combat.common_dmg_.add(0.5)],
      },
    ],
    [],
    'nonCrit'
  )

// "For every 5 Energy consumed by EX Special Attack: Raining Iron Petals, the
// following Basic Attack: Falling Petals - Slaughter's DMG increases by 5%", up
// to 120 Energy. HakushinData c89ce79, character/1461.json, Talent 2
describe('Seed — M2 Energy consumed', () => {
  const slaughter = 'BasicAttackFallingPetalsSlaughter_0:standardDmg'

  it.each([
    [2, 0, 0],
    [2, 5, 0.05],
    [2, 60, 0.6],
    [2, 120, 1.2],
    [1, 60, 0],
    [1, 120, 0],
  ])(
    'at M%i with %i Energy, gives Slaughter %d DMG Bonus',
    (mindscape, energy, bonus) => {
      const ratio =
        seed(mindscape, energy).formula(key, slaughter) /
        seed(mindscape).formula(key, slaughter)
      expect(ratio).toBeCloseTo((1.5 + bonus) / 1.5, 6)
    }
  )

  const none = seed(2)
  const full = seed(2, 120)
  it.each([
    'BasicAttackFallingPetalsDownfallFirstForm_0:standardDmg',
    'BasicAttackFallingPetalsDownfallSecondForm_0:standardDmg',
    'BasicAttackChrysanthemumWheelDance_0:standardDmg',
    'BasicAttackChrysanthemumWheelDance_1:standardDmg',
    'BasicAttackChrysanthemumWheelDance_2:standardDmg',
    'BasicAttackChrysanthemumWheelDance_3:standardDmg',
    'EXSpecialAttackRainingIronPetals_0:standardDmg',
    'UltimateClockworkGardenBloom_0:standardDmg',
    'BasicAttackFallingPetalsSlaughter_0:dazeBuildup',
    'BasicAttackFallingPetalsSlaughter_0:anomBuildup',
  ] satisfies Hit[])('leaves %s unchanged', (hit) => {
    const base = none.formula(key, hit)
    expect(base).toBeGreaterThan(0)
    expect(full.formula(key, hit)).toBeCloseTo(base, 6)
  })
})

// "fires 3 additional laser beams, each dealing 165% of ATK as DMG".
// HakushinData c89ce79, character/1461.json, Talent 6
describe('Seed — M6 laser beams', () => {
  // The generic hit deals 150% of ATK. Seed's DMG Bonus applies to both, and
  // the enemy resists neither
  it.each([
    [5, 0],
    [6, 3 * 1.65],
  ])('at M%i, one trigger deals %d of ATK', (mindscape, multiplier) => {
    const { formula } = seed(mindscape)
    expect(
      formula(key, 'm6_dmg') / formula(key, 'standardDmgInst')
    ).toBeCloseTo(multiplier / 1.5, 6)
  })
})
