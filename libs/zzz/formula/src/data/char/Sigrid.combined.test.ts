import { squad } from './testSquad'

// 3.4 HakushinData c89ce79, character/1591.json:1041 (Tempered),
// 1606 (Legion of the Skies) and 1637–1649 (M3–M5).
const key = 'Sigrid'

it('adds Tempered to Contamination and M4 only on Converging Spear', () => {
  // With no other DMG bonuses and CRIT disabled, the damage ratios
  // isolate the DMG Bonus Multiplier.
  const build = (active: number) =>
    squad(
      [
        {
          key,
          mindscape: 4,
          conds: { tempered: active, contamination: active, skyKnight: active },
        },
        { key: 'Anby' },
      ],
      [],
      'nonCrit'
    )
  const off = build(0)
  const on = build(1)
  for (const [hit, multiplier] of [
    ['BasicAttackConvergingSpear1stStage_0:standardDmg', 1.53],
    ['BasicAttackConvergingSpear2ndStage_0:standardDmg', 1.53],
    ['BasicAttackConvergingSpear3rdStage_0:standardDmg', 1.53],
    ['ChainAttackEncroachingIce_0:standardDmg', 1.33],
  ] as const) {
    expect(on.formula(key, hit) / off.formula(key, hit), hit).toBeCloseTo(
      multiplier,
      6
    )
  }
  const teammateHit = 'BasicAttackTurboVolt_0:standardDmg'
  expect(on.formula('Anby', teammateHit)).toEqual(
    off.formula('Anby', teammateHit)
  )
})

it.each([3, 5])(
  'M%i raises all five skills by exactly two levels',
  (mindscape) => {
    const build = (rank: number, increase: number) =>
      squad([
        {
          key,
          mindscape: rank,
          skills: {
            basic: 1 + increase,
            dodge: 2 + increase,
            assist: 3 + increase,
            special: 4 + increase,
            chain: 5 + increase,
          },
        },
      ])
    const before = build(mindscape - 1, 0)
    const manual = build(mindscape - 1, 2)
    const unlocked = build(mindscape, 0)
    for (const hit of [
      'BasicAttackConvergingSpear1stStage_0',
      'DodgeCounterCounterthrust_0',
      'AssistFollowUpDevouringFrost_0',
      'EXSpecialAttackScatteredJade_0',
      'ChainAttackEncroachingIce_0',
    ]) {
      for (const dim of ['standardDmg', 'dazeBuildup']) {
        const target = `${hit}:${dim}`
        const value = unlocked.formula(key, target)
        expect(value, target).toBeGreaterThan(before.formula(key, target))
        expect(value, target).toEqual(manual.formula(key, target))
      }
    }
  }
)
