import { conditionalEntries, enemy, enemyDebuff, ownBuff } from '../util'
import { type CritMode, squad } from './testSquad'

const key = 'Sigrid'
const basic = 'BasicAttackFrostTippedSpear_0:standardDmg'

describe('Sigrid — Sky Knight', () => {
  // 3.4 Core table, independently verified against the production overrides in #157.
  it.each(Array.from([0.33, 0.39, 0.44, 0.5, 0.55, 0.61, 0.66].entries()))(
    'grants combat CRIT Rate at Core level %i without changing initial stats',
    (core, bonus) => {
      const off = squad([{ key, core }])
      const on = squad([{ key, core, conds: { skyKnight: 1 } }])
      expect(on.initial(key, 'crit_')).toBeCloseTo(off.initial(key, 'crit_'))
      expect(on.final(key, 'crit_')).toBeCloseTo(
        off.final(key, 'crit_') + bonus
      )
    }
  )

  it('caps average DMG and leaves forced non-critical hits unchanged at Core F', () => {
    const hit = (skyKnight: number, extraCrit = 0, mode: CritMode = 'avg') =>
      squad(
        [
          {
            key,
            conds: { skyKnight },
            stats: [ownBuff.initial.crit_.add(extraCrit)],
          },
        ],
        [],
        mode
      ).formula(key, basic)
    const toCap = 1 - squad([{ key }]).final(key, 'crit_') - 0.66
    expect(hit(1)).toBeGreaterThan(hit(0))
    expect(hit(1, toCap - 0.01)).toBeLessThan(hit(1, toCap))
    expect(hit(1, toCap)).toBeCloseTo(hit(1, toCap + 0.1))
    expect(hit(1, toCap)).toBeCloseTo(hit(0, 0, 'crit'))
    expect(hit(1, 0, 'nonCrit')).toBeCloseTo(hit(0, 0, 'nonCrit'))
  })

  it.each([
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ])(
    'adds personal Stun DMG only in stance (Stunned %i, timed %i)',
    (stunned, skyKnight) => {
      for (const [base, boosted] of [
        [1.5, 1.7],
        [1.8, 2],
      ]) {
        const build = (aerialPatrolSpear: number) =>
          squad(
            [
              { key, conds: { aerialPatrolSpear, skyKnight } },
              { key: 'Yanagi' },
            ],
            [
              conditionalEntries('enemy', key, null)('isStunned', stunned),
              conditionalEntries('enemy', 'Yanagi', null)('isStunned', stunned),
              enemyDebuff.common.stun_.add(base - 1.5),
            ]
          )
        const off = build(0)
        const on = build(1)
        expect(on.calc.compute(enemy.common.stun_).val).toBeCloseTo(base)
        expect(on.final(key, 'crit_')).toBeCloseTo(
          squad([{ key }]).final(key, 'crit_') + skyKnight * 0.66
        )
        for (const hit of [basic, 'standardDmgInst'] as const) {
          expect(on.formula(key, hit) / off.formula(key, hit)).toBeCloseTo(
            stunned ? boosted / base : 1
          )
        }
        expect(on.formula('Yanagi', 'standardDmgInst')).toBeCloseTo(
          off.formula('Yanagi', 'standardDmgInst')
        )
      }
    }
  )

  it.each([3, 4, 5, 6])(
    'ties the M4 DMG bonus to the timed effect at M%i',
    (mindscape) => {
      for (const aerialPatrolSpear of [0, 1]) {
        const build = (skyKnight: number) =>
          squad(
            [
              {
                key,
                mindscape,
                conds: { aerialPatrolSpear, skyKnight },
                stats: [ownBuff.combat.common_dmg_.add(0.3)],
              },
              { key: 'Yanagi' },
            ],
            [],
            'nonCrit'
          )
        const off = build(0)
        const on = build(1)
        expect(on.formula(key, basic) / off.formula(key, basic)).toBeCloseTo(
          mindscape < 4 ? 1 : 1.48 / 1.3
        )
        expect(on.formula('Yanagi', 'standardDmgInst')).toBeCloseTo(
          off.formula('Yanagi', 'standardDmgInst')
        )
      }
    }
  )

  it('ignores obsolete placeholder settings for Sigrid and her teammate', () => {
    const savedBuild = (conds?: Record<string, number>) =>
      squad([{ key, mindscape: 6, conds }, { key: 'Yanagi' }])
    const plain = savedBuild()
    const old = savedBuild({
      boolConditional: 1,
      listConditional: 1,
      numConditional: 1,
    })
    expect(old.formula(key, basic)).toBeCloseTo(plain.formula(key, basic))
    expect(old.formula('Yanagi', 'standardDmgInst')).toBeCloseTo(
      plain.formula('Yanagi', 'standardDmgInst')
    )
  })
})
