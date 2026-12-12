import { ownBuff } from '../util'
import { squad } from './testSquad'

// 3.4, HakushinData c89ce79 character/1591.json, Converging Spear and
// Encroaching Ice. Configured bonuses and hit coverage verified in #157.
const stages = [
  'BasicAttackConvergingSpear1stStage_0',
  'BasicAttackConvergingSpear2ndStage_0',
  'BasicAttackConvergingSpear3rdStage_0',
] as const

describe('Sigrid’s Converging Spear', () => {
  it.each([
    { tempered: 1, successfulBlock: 0, dmg: 1.2, daze: 1 },
    { tempered: 0, successfulBlock: 1, dmg: 1, daze: 2 },
    { tempered: 1, successfulBlock: 1, dmg: 1.2, daze: 2 },
  ])(
    'applies Tempered ($tempered) and block ($successfulBlock) once per selected cast',
    ({ tempered, successfulBlock, dmg, daze }) => {
      const mate = { key: 'Billy' } as const
      const base = squad([{ key: 'Sigrid' }, mate])
      const active = squad([
        { key: 'Sigrid', conds: { tempered, successfulBlock } },
        mate,
      ])
      for (const stage of stages) {
        const damage = `${stage}:standardDmg` as const
        const stun = `${stage}:dazeBuildup` as const
        const anomaly = `${stage}:anomBuildup` as const
        // Re-evaluating the saved cast must neither consume nor stack the effects.
        for (let i = 0; i < 2; i++) {
          expect(
            active.formula('Sigrid', damage) / base.formula('Sigrid', damage),
            damage
          ).toBeCloseTo(dmg, 6)
          expect(
            active.formula('Sigrid', stun) / base.formula('Sigrid', stun),
            stun
          ).toBeCloseTo(daze, 6)
          expect(active.formula('Sigrid', anomaly), anomaly).toEqual(
            base.formula('Sigrid', anomaly)
          )
        }
      }
      for (const dimension of [
        'standardDmg',
        'dazeBuildup',
        'anomBuildup',
      ] as const) {
        for (const hit of [
          'ChainAttackEncroachingIce_0',
          'BasicAttackFrostTippedSpear_3',
        ] as const) {
          const name = `${hit}:${dimension}` as const
          expect(active.formula('Sigrid', name), name).toEqual(
            base.formula('Sigrid', name)
          )
        }
        const teammateHit = `BasicAttackFullFirepower_0:${dimension}` as const
        expect(active.formula('Billy', teammateHit), teammateHit).toEqual(
          base.formula('Billy', teammateHit)
        )
      }
    }
  )

  it('adds to existing attacker DMG and Daze bonuses', () => {
    const stats = [
      ownBuff.combat.dazeInc_.add(0.2),
      ownBuff.combat.common_dmg_.add(0.5),
    ]
    const base = squad([{ key: 'Sigrid', stats }])
    const active = squad([
      { key: 'Sigrid', stats, conds: { successfulBlock: 1, tempered: 1 } },
    ])
    for (const stage of stages) {
      const daze = `${stage}:dazeBuildup` as const
      const dmg = `${stage}:standardDmg` as const
      expect(
        active.formula('Sigrid', daze) / base.formula('Sigrid', daze),
        stage
      ).toBeCloseTo(2.2 / 1.2, 6)
      expect(
        active.formula('Sigrid', dmg) / base.formula('Sigrid', dmg),
        stage
      ).toBeCloseTo(1.7 / 1.5, 6)
    }
  })
})
