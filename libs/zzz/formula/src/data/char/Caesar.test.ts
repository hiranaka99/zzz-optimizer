import { ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Caesar'

// The Additional Ability debuff adds 25% to the DMG Bonus of squad members'
// hits, not to the DMG Taken Multiplier (#535):
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/CaesarAbility/Caesar_MathSkill.json#L169-L193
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

// The values of character/1071.json in HakushinData c89ce79, at skill level 1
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
