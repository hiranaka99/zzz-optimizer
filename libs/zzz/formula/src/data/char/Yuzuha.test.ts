import { ownBuff, type TagMapNodeEntries } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'Yuzuha'

// "Tanuki Kama inherits Yuzuha's initial ATK." HakushinData c89ce79,
// character/1411.json:292 (text), :733 and :759 (its DMG Multipliers), :303
// (Tanuki Claws' first hit), and:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yuzuha_SummonKuriaki_Default.json#L4-L11
describe('Yuzuha — Basic Attack: Tanuki Helper', () => {
  const coordinated = 'BasicAttackTanukiHelper_0:standardDmg'
  const autoAttack = 'BasicAttackTanukiHelper_1:standardDmg'
  // Yuzuha's own hit, which scales with her in-combat ATK
  const claws = 'BasicAttackTanukiClaws_0:standardDmg'

  type Hit = typeof coordinated | typeof autoAttack | typeof claws
  type Setup = Pick<SquadMember, 'stats' | 'conds'>
  const damage = (hit: Hit, setup: Setup = {}) =>
    squad([{ key, ...setup }]).formula(key, hit)

  // At level 11, 110% + 10% per level above 1, next to 37.7% + 3.5%
  it.each([coordinated, autoAttack] as const)(
    '%s has a 2.1 DMG Multiplier',
    (hit) => {
      expect(damage(hit)).toBeGreaterThan(0)
      expect(damage(hit) / damage(claws)).toBeCloseTo(2.1 / 0.727, 6)
    }
  )

  it.each([coordinated, autoAttack] as const)(
    '%s ignores +1,000 in-combat ATK',
    (hit) => {
      const gain = (hit: Hit) =>
        damage(hit, { stats: [ownBuff.combat.atk.add(1000)] }) / damage(hit)
      expect(gain(claws)).toBeGreaterThan(1.5)
      expect(gain(hit)).toBeCloseTo(1, 6)
    }
  )

  it.each([coordinated, autoAttack] as const)(
    '%s ignores the ATK of Tanuki Wish',
    (hit) => {
      // Tanuki Wish also gives +15% DMG Bonus, so compare with that alone
      const gain = (hit: Hit) =>
        damage(hit, { conds: { tanuki_wish: 1 } }) /
        damage(hit, { stats: [ownBuff.combat.common_dmg_.add(0.15)] })
      expect(gain(claws)).toBeGreaterThan(1.3)
      expect(gain(hit)).toBeCloseTo(1, 6)
    }
  )

  it.each([coordinated, autoAttack] as const)(
    '%s scales with initial ATK',
    (hit) => {
      const atk = squad([{ key }]).initial(key, 'atk')
      const stats = [ownBuff.initial.atk.add(atk)]
      expect(damage(hit, { stats }) / damage(hit)).toBeCloseTo(2, 6)
    }
  )
})

// Each shell deals 300% of her ATK, and Mindscape 4 adds 30% to the DMG of her
// Assist Follow-Ups. HakushinData c89ce79, character/1411.json:1866
// and :1854, and:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yuzuha_Talent_03.json#L17-L63
describe('Yuzuha — Mindscape 6 powerful shells', () => {
  const shell = (mindscape: number, stats: TagMapNodeEntries = []) =>
    squad([{ key, mindscape, stats }]).formula(key, 'm6_dmg')

  it('deal nothing below Mindscape 6', () => {
    expect(shell(5)).toBe(0)
    expect(shell(6)).toBeGreaterThan(0)
  })

  it('get the +30% DMG Bonus of Mindscape 4', () => {
    // Mindscapes 3 and 5 raise Basic to level 15: 37.7% + 14 × 3.5% ATK
    const claws = squad([{ key, mindscape: 6 }]).formula(
      key,
      'BasicAttackTanukiClaws_0:standardDmg'
    )
    expect(shell(6) / claws).toBeCloseTo((3 * 1.3) / 0.867, 6)
  })

  it('get other Assist Follow-Up DMG Bonuses, and none for other attacks', () => {
    const gain = (type: 'assistFollowUp' | 'basic') =>
      shell(6, ownBuff.combat.dmg_.addWithDmgType(type, 0.5)) / shell(6)
    expect(gain('assistFollowUp')).toBeCloseTo(1.8 / 1.3, 6)
    expect(gain('basic')).toBeCloseTo(1, 6)
  })
})
