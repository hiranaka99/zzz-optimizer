import { ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Caesar'

// The Additional Ability debuff adds 25% to the DMG Bonus of squad members'
// hits, not to the DMG Taken Multiplier (#535). HakushinData c89ce79,
// character/1071.json:1860, and:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/CaesarAbility/Caesar_MathSkill.json#L169-L187
describe('Caesar — Battle Spirit', () => {
  /** A hit of Piper, who shares Caesar's faction, or of Lycaon, who doesn't */
  const hits = {
    Piper: 'BasicAttackLoadUpAndRollOut_0:standardDmg',
    Lycaon: 'BasicAttackMoonHunter_0:standardDmg',
  } as const
  const gain = (
    mate: keyof typeof hits,
    dmg_: number,
    conds: Record<string, number>
  ) => {
    const damage = (conds: Record<string, number>) =>
      squad([
        { key, conds },
        { key: mate, stats: [ownBuff.combat.common_dmg_.add(dmg_)] },
      ]).formula(mate, hits[mate])
    const off = damage({})
    expect(off).toBeGreaterThan(0)
    return damage(conds) / off
  }

  it.each([
    [0, 1.25],
    [0.6, 1.15625],
  ])('with %d DMG Bonus on Piper, multiplies DMG by %d', (dmg_, ratio) => {
    expect(gain('Piper', dmg_, { ability_debuff: 1 })).toBeCloseTo(ratio, 6)
  })

  it('needs a member with Defensive Assist or of the same faction', () => {
    expect(gain('Lycaon', 0, { ability_debuff: 1 })).toBeCloseTo(1, 6)
    expect(
      gain('Lycaon', 0, { ability_debuff: 1, can_defensive_assist: 1 })
    ).toBeCloseTo(1.25, 6)
  })
})

// HakushinData c89ce79, character/1071.json:1607-1702, at skill level 1
it('Caesar — Counter Assist: Bastion Suppression deals DMG, Daze and buildup', () => {
  const caesar = squad([{ key, skills: { assist: 1 } }], [], 'nonCrit')
  const follow = 'AssistFollowUpAidingBlade_0'
  const counter = 'CounterAssistBastionSuppression_0'
  for (const [dim, ratio] of [
    ['standardDmg', 9.262 / 4.072],
    ['dazeBuildup', 7.244 / 3.563],
    ['anomBuildup', 705.23 / 346.97],
  ] as const) {
    const base = caesar.formula(key, `${follow}:${dim}`)
    expect(base, dim).toBeGreaterThan(0)
    expect(caesar.formula(key, `${counter}:${dim}`) / base, dim).toBeCloseTo(
      ratio,
      6
    )
  }
})

// Radiant Aegis raises Energy Generation Rate by 10% only at Mindscape 2+ (#536),
// which isn't part of Energy Regen (#773).
// Core F and Mindscape 2 in HakushinData c89ce79
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1071.json#L1943
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1071.json#L1969
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/CaesarAbility/Caesar_UniqueSkill.json#L510-L520
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/CaesarAbility/Caesar_UniqueSkill.json#L676
it.each([
  [0, 0, 1000],
  [1, 0, 1000],
  [2, 0.1, 1500],
  [6, 0.1, 1500],
])(
  'Caesar — at Mindscape %i, Radiant Aegis gives %d Energy Generation Rate and %d ATK',
  (mindscape, enerGenRate_, atk) => {
    for (const [radiant_aegis, rate, bonus] of [
      [0, 0, 0],
      [1, enerGenRate_, atk],
    ]) {
      const { final, initial } = squad([
        { key, mindscape, conds: { radiant_aegis } },
        { key: 'Anby' },
      ])
      expect(final(key, 'enerGenRate_')).toBeCloseTo(rate, 6)
      expect(final(key, 'enerRegen')).toBeCloseTo(1.2, 6)
      expect(final('Anby', 'atk') - initial('Anby', 'atk')).toBeCloseTo(
        bonus,
        6
      )
    }
  }
)

// Mindscape 6 adds 50% to the DMG Bonus of both skills, and 50% more on the
// primary target (#536). HakushinData c89ce79, character/1071.json:1993, and:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/CaesarAbility/Caesar_Talent_04.json#L78-L126
describe('Caesar — Mindscape 6 DMG Bonus', () => {
  const gain = (
    hit:
      | 'EXSpecialAttackOverpoweredShieldBash_0'
      | 'AssistFollowUpAidingBlade_0'
      | 'CounterAssistBastionSuppression_0',
    dmg_: number
  ) => {
    const damage = (mindscape: number) =>
      squad(
        [{ key, mindscape, stats: [ownBuff.combat.common_dmg_.add(dmg_)] }],
        [],
        'crit'
      ).formula(key, `${hit}:standardDmg`)
    const m5 = damage(5)
    expect(m5).toBeGreaterThan(0)
    return damage(6) / m5
  }

  it.each([
    'EXSpecialAttackOverpoweredShieldBash_0',
    'AssistFollowUpAidingBlade_0',
  ] as const)('adds +1 DMG Bonus to %s', (hit) => {
    expect(gain(hit, 0)).toBeCloseTo(2, 6)
    expect(gain(hit, 0.6)).toBeCloseTo(1.625, 6)
  })

  it('leaves other hits alone', () => {
    expect(gain('CounterAssistBastionSuppression_0', 0)).toBeCloseTo(1, 6)
  })
})
