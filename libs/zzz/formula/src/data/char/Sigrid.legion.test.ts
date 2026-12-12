import { conditionalEntries, ownBuff } from '../util'
import { squad } from './testSquad'

// 3.4 Legion of the Skies and Long, Long Ago
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1591.json#L1601-L1627
describe('Sigrid’s Legion of the Skies', () => {
  const key = 'Sigrid'
  const hit = 'BasicAttackFrostTippedSpear_0:standardDmg'

  it.each([
    [1, 0, 132],
    [30, 2, 480],
    [60, 5, 840],
  ])('adds flat combat ATK at level %i', (level, promotion, bonus) => {
    const member = { key, level, promotion, core: 0 } as const
    const solo = squad([member])
    const eligible = squad([member, { key: 'Anby' }])
    expect(eligible.initial(key, 'atk')).toBe(solo.initial(key, 'atk'))
    expect(eligible.final(key, 'atk') - solo.final(key, 'atk')).toBeCloseTo(
      bonus
    )
  })

  it.each([
    { squadKeys: [], flatAtk: 0, dmgRatio: 1 },
    { squadKeys: ['Billy'], flatAtk: 0, dmgRatio: 1 },
    { squadKeys: ['Nicole'], flatAtk: 840, dmgRatio: 1.15 },
    { squadKeys: ['Anby'], flatAtk: 840, dmgRatio: 1.15 },
    { squadKeys: ['Anby', 'Nicole'], flatAtk: 840, dmgRatio: 1.15 },
  ] as const)(
    'checks eligibility once with $squadKeys and requires Contamination for DMG',
    ({ squadKeys, flatAtk, dmgRatio }) => {
      const teammates = squadKeys.map((key) => ({ key }))
      const off = squad([{ key }, ...teammates])
      const on = squad([{ key, conds: { contamination: 1 } }, ...teammates])
      for (const result of [off, on]) {
        expect(
          result.final(key, 'atk') - result.initial(key, 'atk')
        ).toBeCloseTo(flatAtk)
      }
      expect(on.formula(key, hit) / off.formula(key, hit)).toBeCloseTo(dmgRatio)
    }
  )

  it('does not infer Contamination from Windswept or Stun', () => {
    const members = [{ key }, { key: 'Anby' }] as const
    const base = squad(members).formula(key, hit)
    const windswept = conditionalEntries('anomaly', key, null)('windswept', 1)
    const stunned = conditionalEntries('enemy', key, null)('isStunned', 1)
    expect(squad(members, [windswept]).formula(key, hit)).toBeCloseTo(base)
    expect(squad(members, [stunned]).formula(key, hit)).toBeCloseTo(base * 1.5)
  })

  it('applies M1 to initial ATK alongside other combat percentages, before flat ATK', () => {
    const base = squad([{ key }]).initial(key, 'atk')
    const initialAtk = ownBuff.initial.atk.add(2000 - base)
    for (const [mindscape, expected] of [
      [0, 2840],
      [1, 3340],
    ]) {
      for (const overflow of [0, 1]) {
        const result = squad([
          { key, mindscape, stats: [initialAtk], conds: { overflow } },
          { key: 'Nicole' },
        ])
        expect(result.initial(key, 'atk')).toBeCloseTo(2000)
        expect(result.final(key, 'atk')).toBeCloseTo(expected)
      }
    }
    for (const mindscape of [1, 6]) {
      const solo = squad([
        { key, mindscape, stats: [initialAtk, ownBuff.combat.atk_.add(0.1)] },
      ])
      expect(solo.initial(key, 'atk')).toBeCloseTo(2000)
      expect(solo.final(key, 'atk')).toBeCloseTo(2700)
    }
  })

  it('keeps Legion and M1 personal', () => {
    const anby = { key: 'Anby' } as const
    const solo = squad([anby])
    const teamed = squad([
      anby,
      { key, mindscape: 1, conds: { contamination: 1 } },
    ])
    const basic = 'BasicAttackTurboVolt_0:standardDmg'
    expect(teamed.final('Anby', 'atk')).toEqual(solo.final('Anby', 'atk'))
    expect(teamed.formula('Anby', basic)).toEqual(solo.formula('Anby', basic))
  })
})
