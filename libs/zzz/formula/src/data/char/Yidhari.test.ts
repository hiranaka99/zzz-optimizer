import { enemy, ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Yidhari'

// The bonus grows until 50% missing HP and then stays at its maximum, 100% at
// Core F. HakushinData c89ce79, character/1051.json:1908-1909
describe('Yidhari — missing HP', () => {
  it.each([
    [0, 0],
    [25, 0.5],
    [50, 1],
    [75, 1],
  ])(
    'at missing HP %i, the Core Passive gives %d DMG Bonus',
    (missingHp, bonus) => {
      const { final } = squad([{ key, conds: { missingHp } }])
      expect(final(key, 'common_dmg_')).toBeCloseTo(bonus, 6)
    }
  )

  it.each([
    [0, 0],
    [25, 0],
    [49, 0],
    [50, 0.3],
    [75, 0.3],
  ])(
    'at missing HP %i, the Additional Ability gives %d CRIT DMG',
    (missingHp, bonus) => {
      const critDmg = (
        conds: Record<string, number>,
        mate: 'Koleda' | 'Nicole' | 'Yixuan'
      ) => squad([{ key, conds }, { key: mate }]).final(key, 'crit_dmg_')
      const gain = (mate: Parameters<typeof critDmg>[1]) =>
        critDmg({ missingHp }, mate) - critDmg({}, mate)
      // Needs a Stun or Support teammate
      expect(gain('Koleda')).toBeCloseTo(bonus, 6)
      expect(gain('Nicole')).toBeCloseTo(bonus, 6)
      expect(gain('Yixuan')).toBeCloseTo(0, 6)
    }
  )
})

// HakushinData c89ce79, character/1051.json:261, :934, :944 and :1931
describe('Yidhari — heals', () => {
  /** Her heals at 20,000 final Max HP */
  const heals = (mindscape: number, missingHp: number) => {
    const member = { key, mindscape, conds: { missingHp } } as const
    const hp = squad([member]).final(key, 'hp')
    const { final, formula } = squad([
      { ...member, stats: [ownBuff.combat.hp.add(20_000 - hp)] },
    ])
    expect(final(key, 'hp')).toBeCloseTo(20_000, 6)
    return {
      crushingStrike: formula(key, 'crushingStrike_heal'),
      frostCoil: formula(key, 'frostCoil_heal'),
      glacialCrush: formula(key, 'glacialCrush_heal'),
      m1_glacialCrush: formula(key, 'm1_glacialCrush_heal'),
    }
  }

  it.each([
    [0, 0, 0, 0],
    [0, 50, 3300, 0],
    [0, 75, 4950, 0],
    [1, 0, 0, 0],
    [1, 50, 3300, 6600],
    [1, 75, 4950, 9900],
  ])(
    'at Mindscape %i and missing HP %i, EX Special Attacks heal %i and a chained one %i',
    (mindscape, missingHp, exSpecial, chained) => {
      const heal = heals(mindscape, missingHp)
      // 10% of Max HP, however much HP is missing
      expect(heal.crushingStrike).toBeCloseTo(2000, 6)
      expect(heal.frostCoil).toBeCloseTo(exSpecial, 6)
      expect(heal.glacialCrush).toBeCloseTo(exSpecial, 6)
      expect(heal.m1_glacialCrush).toBeCloseTo(chained, 6)
    }
  )
})

// The 3rd hit gains `CurChargeFrame / 86 * 30%` DMG Bonus after a charged
// attack. HakushinData c89ce79, character/1051.json:266
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yidhari_ChargeAttack.json#L473-L504
describe('Yidhari — charged Basic Attack: Crushing Strike', () => {
  const thirdHit = 'BasicAttackCrushingStrike_3:sheerDmg'
  /** Against an enemy that resists Ice, with 80% DMG Bonus */
  const damage = (crushingStrikeCharge: number) =>
    squad(
      [
        {
          key,
          conds: { crushingStrikeCharge },
          stats: [ownBuff.combat.common_dmg_.add(0.8)],
        },
      ],
      [enemy.common.res_.ice.add(0.2)]
    )

  it.each([
    [0, 1.8],
    [50, 1.95],
    [100, 2.1],
  ])(
    'at charge %i, the 3rd hit has a DMG Bonus Multiplier of %d',
    (charge, multiplier) => {
      const ratio =
        damage(charge).formula(key, thirdHit) / damage(0).formula(key, thirdHit)
      expect(ratio).toBeCloseTo(multiplier / 1.8, 6)
    }
  )

  // DMG Multipliers at Lv. 11. HakushinData c89ce79, character/1051.json:278-290 and
  // :356-368
  it('keeps the 3rd hit on Ice, Basic Attack and Sheer Force like the 1st', () => {
    const { formula } = damage(0)
    expect(
      formula(key, thirdHit) /
        formula(key, 'BasicAttackCrushingStrike_0:sheerDmg')
    ).toBeCloseTo((2.078 + 10 * 0.189) / (0.607 + 10 * 0.056), 6)
  })

  it.each([
    'BasicAttackCrushingStrike_0:sheerDmg',
    'BasicAttackCrushingStrike_1:sheerDmg',
    'BasicAttackCrushingStrike_2:sheerDmg',
    'BasicAttackCrushingStrike_3:dazeBuildup',
    'BasicAttackCrushingStrike_3:anomBuildup',
    'BasicAttackFrostbiteEmbrace_0:sheerDmg',
    'BasicAttackFrostbiteEmbrace_1:sheerDmg',
    'BasicAttackFrostbiteEmbrace_2:sheerDmg',
    'BasicAttackFrostbiteEmbrace_3:sheerDmg',
    'EXSpecialAttackFrostCoil_0:sheerDmg',
  ] as const)('leaves %s unchanged', (hit) => {
    const base = damage(0).formula(key, hit)
    expect(base).toBeGreaterThan(0)
    expect(damage(100).formula(key, hit)).toBeCloseTo(base, 6)
  })
})
