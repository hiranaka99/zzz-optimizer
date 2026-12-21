import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { formulas } from '../testFormulas'
import { conditionalEntries, enemy } from '../util'
import { squad } from './testSquad'

const key = 'NangongYu'
type AnbyHit = keyof (typeof formulas)['Anby'] & string

/** The enemy is Stunned, with the setting saved on `member` */
const stunnedOn = (member: CharacterKey, value = 1) =>
  conditionalEntries('enemy', member, null)('isStunned', value)

/** `member`'s Anomaly Buildup on a Stunned enemy, over the same squad's on one that isn't */
function buildupGain(
  teammates: CharacterKey[],
  hit: string,
  savedOn: CharacterKey
) {
  const members = [{ key }, ...teammates.map((key) => ({ key }))] as const
  const buildup = (stunned: number) =>
    squad(members, [stunnedOn(savedOn, stunned)]).formula(
      'Anby',
      `${hit}:anomBuildup` as AnbyHit
    )
  expect(buildup(0)).toBeGreaterThan(0)
  return buildup(1) / buildup(0)
}

// ZZZ 3.4 Additional Ability: Angel Captain, HakushinData c89ce79,
// character/1511.json. "When another character in your squad is an Anomaly
// character or shares the same Faction": Burnice is Anomaly from another
// Faction, Sunna is Support from Nangong Yu's. Anby and Nicole are neither.
describe('Nangong Yu — Additional Ability: Angel Captain', () => {
  describe('squad Anomaly Buildup on a Stunned enemy', () => {
    const anbyHits = [
      ['ChainAttackElectroEngine_0', 1.6],
      ['UltimateOverdriveEngine_0', 1.3],
      ['BasicAttackThunderbolt_0', 1.3],
    ] as const

    it.each(['Burnice', 'Sunna'] as const)(
      'with %s, raises Chain Attacks by 60% and other attacks by 30%',
      (teammate) => {
        for (const [hit, gain] of anbyHits)
          expect(buildupGain([teammate, 'Anby'], hit, key)).toBeCloseTo(gain)
      }
    )

    it('changes nothing without a qualifying teammate', () => {
      for (const teammates of [['Anby'], ['Anby', 'Nicole']] as const)
        for (const [hit] of anbyHits)
          expect(buildupGain([...teammates], hit, key)).toBeCloseTo(1)
    })

    it('changes nothing on an enemy that is not Stunned', () => {
      const buildup = (members: CharacterKey[], hit: string) =>
        squad(members.map((key) => ({ key }))).formula(
          'Anby',
          `${hit}:anomBuildup` as AnbyHit
        )
      for (const [hit] of anbyHits)
        expect(buildup([key, 'Sunna', 'Anby'], hit)).toBeCloseTo(
          buildup(['Sunna', 'Anby'], hit)
        )
    })

    // The Stunned setting is saved on the page's main Agent.
    it.each([
      [key, [key, 'Burnice', 'Anby']],
      ['Anby', ['Anby', 'Burnice', key]],
      ['Burnice', ['Burnice', key, 'Anby']],
    ] as [CharacterKey, CharacterKey[]][])(
      'reaches the whole squad with %s as the main Agent',
      (main, members) => {
        const build = (stunned: number) =>
          squad(
            members.map((key) => ({ key })),
            [stunnedOn(main, stunned)]
          )
        const on = build(1)
        const off = build(0)
        for (const [member, name] of [
          [key, 'ChainAttackCometGravity_0'],
          ['Burnice', 'ChainAttackFuelFedFlame_0'],
          ['Anby', 'ChainAttackElectroEngine_0'],
        ] as const) {
          const hit = `${name}:anomBuildup` as never
          expect(off.formula(member, hit)).toBeGreaterThan(0)
          expect(
            on.formula(member, hit) / off.formula(member, hit)
          ).toBeCloseTo(1.6)
          expect(on.final(member, 'anomBuildup_')).toBeCloseTo(0.3)
        }
      }
    )
  })

  describe('Misstep', () => {
    // The squad helper's enemy has a 1.5 Stun DMG Multiplier.
    it.each([
      [0, 1.8],
      [1, 1.8],
      [2, 2.1],
      [6, 2.1],
    ])(
      'at M%i, raises the Stun DMG Multiplier from 1.5 to %f for the whole squad',
      (mindscape, multiplier) => {
        for (const teammate of ['Burnice', 'Sunna'] as const)
          for (const main of [key, 'Anby'] as const) {
            const build = (misstep: number) =>
              squad(
                [
                  { key, mindscape, conds: { misstep } },
                  { key: teammate },
                  { key: 'Anby' },
                ],
                [stunnedOn(main)]
              )
            const on = build(1)
            const off = build(0)
            expect(off.calc.compute(enemy.common.stun_).val).toBeCloseTo(1.5)
            expect(on.calc.compute(enemy.common.stun_).val).toBeCloseTo(
              multiplier
            )
            expect(
              on.formula(main, 'standardDmgInst') /
                off.formula(main, 'standardDmgInst')
            ).toBeCloseTo(multiplier / 1.5)
          }
      }
    )

    it('changes nothing without a qualifying teammate', () => {
      const s = squad(
        [
          { key, mindscape: 2, conds: { misstep: 1 } },
          { key: 'Anby' },
          { key: 'Nicole' },
        ],
        [stunnedOn(key)]
      )
      expect(s.calc.compute(enemy.common.stun_).val).toBeCloseTo(1.5)
    })

    // Ye Shunguang's Veil Vulnerability hits read the Stun DMG Multiplier
    // even while the enemy isn't Stunned.
    it.each([
      ['Anby', 'BasicAttackThunderbolt_0'],
      ['YeShunguang', 'BasicAttackEnlightenedMindSplittingCurrents_0'],
    ] as const)(
      "doesn't change %s's DMG on an enemy that is not Stunned",
      (member, hit) => {
        const damage = (misstep: number, stunned: number) =>
          squad(
            [
              { key, mindscape: 2, conds: { misstep } },
              { key: 'Burnice' },
              { key: member },
            ],
            [stunnedOn(member, stunned)]
          ).formula(member, `${hit}:standardDmg` as never)
        expect(damage(0, 0)).toBeGreaterThan(0)
        expect(damage(1, 0)).toBeCloseTo(damage(0, 0))
        expect(damage(1, 1)).toBeGreaterThan(damage(0, 1))
      }
    )
  })
})
