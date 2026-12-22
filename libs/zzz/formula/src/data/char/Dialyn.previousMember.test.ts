import { describe, expect, it } from 'vitest'
import { conditionalEntries, enemyDebuff, ownBuff } from '../util'
import { type CritMode, type SquadMember, squad } from './testSquad'

const key = 'Dialyn'

// DMG Multipliers at skill level 11 (stats/Data/Characters/Dialyn.json:
// base + 10 levels of growth)
const hits = {
  EXSpecialAttackRock_0: 7.72,
  EXSpecialAttackScissors_0: 10.029,
  EXSpecialAttackPaper_0: 13.397,
} as const

/** The hit's Base DMG, worked out from what a known flat DMG adds to the hit */
function baseDmg(members: readonly SquadMember[], hit: string) {
  const dmg = (flat: number) =>
    squad(
      members.map((member) =>
        member.key === key
          ? {
              ...member,
              stats: [
                ...(member.stats ?? []),
                ownBuff.combat.flat_dmg.add(flat),
              ],
            }
          : member
      )
    ).formula(key, `${hit}:standardDmg` as never)
  const perFlat = (dmg(1000) - dmg(0)) / 1000
  expect(perFlat).toBeGreaterThan(0)
  return dmg(0) / perFlat
}

/** The Base DMG that a hit has on top of its DMG Multiplier times Dialyn's ATK */
function bonus(
  members: readonly SquadMember[],
  hit: keyof typeof hits = 'EXSpecialAttackRock_0'
) {
  return baseDmg(members, hit) - squad(members).final(key, 'atk') * hits[hit]
}

const exDmg = (
  members: readonly SquadMember[],
  critMode: CritMode,
  enemy: SquadMember['stats'] = []
) =>
  squad(members, enemy, critMode).formula(
    key,
    'EXSpecialAttackRock_0:standardDmg'
  )

const dialyn: SquadMember = { key }

// Billy is Attack, Yixuan Rupture, Nicole Support and Anby Stun. The previous
// member of a squad of 3 wraps around: 1 reads 3, 2 reads 1 and 3 reads 2. In a
// squad of 2 it is the other member:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Azural_MathSkill.json#L98-L401
// 320% ATK and 400% Sheer Force: HakushinData c89ce79, character/1481.json
describe('Dialyn: Additional Ability: External Line, previous squad member', () => {
  const orders = {
    1: (prev, other) => [dialyn, other, prev],
    2: (prev, other) => [prev, dialyn, other],
    3: (prev, other) => [other, prev, dialyn],
  } satisfies Record<
    number,
    (prev: SquadMember, other: SquadMember) => SquadMember[]
  >
  const slots = [{ slot: 1 }, { slot: 2 }, { slot: 3 }] as const

  it.each(slots)(
    'adds 320% of the in-combat ATK of an Attack Agent before slot $slot',
    ({ slot }) => {
      const billy = (combatAtk: number): SquadMember => ({
        key: 'Billy',
        stats: [
          ownBuff.initial.atk.add(1500),
          ownBuff.combat.atk_.add(0.3),
          ownBuff.combat.atk.add(combatAtk),
        ],
      })
      const members = orders[slot](billy(4000), { key: 'Nicole' })
      const atk = squad(members).final('Billy', 'atk')
      expect(atk).toBeGreaterThan(5000)
      for (const hit of Object.keys(hits) as (keyof typeof hits)[])
        expect(bonus(members, hit), hit).toBeCloseTo(3.2 * atk, 4)
      // 1000 more in-combat ATK
      expect(
        bonus(orders[slot](billy(5000), { key: 'Nicole' })) - bonus(members)
      ).toBeCloseTo(3200, 4)
    }
  )

  it.each(slots)(
    'adds 400% of the in-combat Sheer Force of a Rupture Agent before slot $slot',
    ({ slot }) => {
      const yixuan: SquadMember = {
        key: 'Yixuan',
        stats: [
          ownBuff.initial.atk.add(2000),
          ownBuff.combat.atk_.add(0.3),
          ownBuff.combat.sheerForce.add(700),
        ],
      }
      const members = orders[slot](yixuan, { key: 'Nicole' })
      const { final, initial } = squad(members)
      const sheerForce = final('Yixuan', 'sheerForce')
      expect(sheerForce).toBeGreaterThan(initial('Yixuan', 'sheerForce') + 700)
      for (const hit of Object.keys(hits) as (keyof typeof hits)[])
        expect(bonus(members, hit), hit).toBeCloseTo(4 * sheerForce, 4)
    }
  )

  it.each(
    slots.flatMap(({ slot }) =>
      (['Nicole', 'Anby'] as const).flatMap((prev) =>
        (['Billy', 'Yixuan'] as const).map((other) => ({ slot, prev, other }))
      )
    )
  )(
    'adds nothing before slot $slot with $prev there and $other in the other slot',
    ({ slot, prev, other }) => {
      const members = orders[slot]({ key: prev }, { key: other })
      for (const hit of Object.keys(hits) as (keyof typeof hits)[])
        expect(bonus(members, hit), hit).toBeCloseTo(0, 4)
      // The rest of the Additional Ability is active: +50% EX Special CRIT DMG
      const critMult = (members: SquadMember[]) =>
        exDmg(members, 'crit') / exDmg(members, 'nonCrit')
      const inactive = critMult(orders[slot]({ key: prev }, { key: 'Rina' }))
      expect(critMult(members) - inactive).toBeCloseTo(0.5)
    }
  )

  it('is multiplied like the rest of the Base DMG', () => {
    // Order alone decides whether Dialyn gets the bonus
    const billy = { key: 'Billy' } as const
    const nicole = { key: 'Nicole' } as const
    const gain = (
      critMode: CritMode,
      stats: SquadMember['stats'] = [],
      enemy: SquadMember['stats'] = []
    ) => {
      const buffed: SquadMember = { key, stats }
      return (
        exDmg([buffed, nicole, billy], critMode, enemy) -
        exDmg([buffed, billy, nicole], critMode, enemy)
      )
    }
    const base = gain('nonCrit')
    // 794 is the level factor at Lv. 60, against 953 DEF. Not Stunned, no RES
    const atk = squad([dialyn, nicole, billy]).final('Billy', 'atk')
    expect(base).toBeCloseTo(3.2 * atk * (794 / (794 + 953)), 4)
    // CRIT DMG: 50% base and 50% from the Additional Ability
    expect(gain('crit') / base).toBeCloseTo(2)
    expect(
      gain('nonCrit', [ownBuff.combat.common_dmg_.add(0.4)]) / base
    ).toBeCloseTo(1.4)
    // The enemy's RES, DMG Taken and Stun DMG Multipliers
    for (const [entry, multiplier] of [
      [enemyDebuff.common.resRed_.physical.add(0.2), 1.2],
      [enemyDebuff.common.dmgInc_.add(0.3), 1.3],
      [conditionalEntries('enemy', key, null)('isStunned', 1), 1.5],
    ] as const)
      expect(gain('nonCrit', [], [entry]) / base).toBeCloseTo(multiplier)
  })

  it('applies to no other EX Special Attack', () => {
    const order = (...keys: SquadMember['key'][]) =>
      squad(keys.map((key) => ({ key, mindscape: 6 })))
    const [bonused, plain] = [
      order(key, 'Nicole', 'Billy'),
      order(key, 'Billy', 'Nicole'),
    ]
    for (const hit of ['EXSpecialAttackGetLost_0:standardDmg', 'm6_dmg']) {
      const dmg = bonused.formula(key, hit as never)
      expect(dmg, hit).toBeGreaterThan(0)
      expect(dmg, hit).toBeCloseTo(plain.formula(key, hit as never))
    }
  })

  it("ignores the previous member's buffs that are limited to some hits", () => {
    const limited = (stat: 'atk' | 'atk_' | 'sheerForce') => [
      ...ownBuff.combat[stat].addWithDmgType('exSpecial', 1),
      ownBuff.combat[stat].physical.add(1),
    ]
    for (const [prev, stats] of [
      ['Billy', [...limited('atk'), ...limited('atk_')]],
      ['Yixuan', [...limited('atk_'), ...limited('sheerForce')]],
    ] as const) {
      const members = (stats: SquadMember['stats']): SquadMember[] => [
        dialyn,
        { key: 'Nicole' },
        { key: prev, stats },
      ]
      const plain = bonus(members([]))
      expect(plain, prev).toBeGreaterThan(1000)
      expect(bonus(members([...stats])), prev).toBeCloseTo(plain, 4)
    }
  })

  it('reads the other member of a squad of 2, in either order', () => {
    const billy: SquadMember = { key: 'Billy' }
    for (const members of [
      [dialyn, billy],
      [billy, dialyn],
    ])
      expect(bonus(members)).toBeCloseTo(
        3.2 * squad(members).final('Billy', 'atk'),
        4
      )
    expect(bonus([dialyn, { key: 'Nicole' }])).toBeCloseTo(0, 4)
  })

  it('adds nothing without a teammate', () => {
    expect(bonus([dialyn])).toBeCloseTo(0, 4)
  })
})
