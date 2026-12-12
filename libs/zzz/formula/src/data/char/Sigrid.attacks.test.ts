import { enemy, ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Sigrid'

// 3.4 HakushinData c89ce79, character/1591.json, Windchase (687–689).
it('Windchase uses Physical bonuses and RES while Counterthrust uses Ice', () => {
  const base = squad([{ key }])
  const physical = squad([
    { key, stats: [ownBuff.combat.dmg_.physical.add(0.5)] },
  ])
  const ice = squad([{ key, stats: [ownBuff.combat.dmg_.ice.add(0.5)] }])
  const physicalRes = squad([{ key }], [enemy.common.res_.physical.add(0.2)])
  const iceRes = squad([{ key }], [enemy.common.res_.ice.add(0.2)])

  const dash = 'DashAttackWindchase_0:standardDmg'
  const counter = 'DodgeCounterCounterthrust_0:standardDmg'
  const dashDmg = base.formula(key, dash)
  const counterDmg = base.formula(key, counter)
  expect(dashDmg).toBeGreaterThan(0)
  expect(counterDmg).toBeGreaterThan(0)
  expect(physical.formula(key, dash)).toBeCloseTo(dashDmg * 1.5)
  expect(physicalRes.formula(key, dash)).toBeCloseTo(dashDmg * 0.8)
  expect(ice.formula(key, dash)).toEqual(dashDmg)
  expect(iceRes.formula(key, dash)).toEqual(dashDmg)
  expect(physical.formula(key, counter)).toEqual(counterDmg)
  expect(physicalRes.formula(key, counter)).toEqual(counterDmg)
  expect(ice.formula(key, counter)).toBeCloseTo(counterDmg * 1.5)
  expect(iceRes.formula(key, counter)).toBeCloseTo(counterDmg * 0.8)
})

// 3.4 HakushinData c89ce79, character/1591.json:1604 (Unbridled Spear)
// and 1631 (M2). Each Converging Spear stage is a separate target.
const spears = [
  'BasicAttackFrostTippedSpear_3',
  'BasicAttackConvergingSpear1stStage_0',
  'BasicAttackConvergingSpear2ndStage_0',
  'BasicAttackConvergingSpear3rdStage_0',
  'DodgeCounterCounterthrust_0',
  'EXSpecialAttackScatteredJade_0',
  'EXSpecialAttackShatteredJade_0',
  'AssistFollowUpDevouringFrost_0',
  'ChainAttackEncroachingIce_0',
  'UltimateFrozenHeavens_0',
]

function withPen(mindscape: number, extraPen = 0) {
  return squad([
    {
      key,
      mindscape,
      stats: [ownBuff.initial.pen_.add(0.1), ownBuff.combat.pen_.add(extraPen)],
    },
    { key: 'Anby' },
  ])
}

it('M2 adds 24 percentage points to existing PEN Ratio for each eligible hit', () => {
  const m1 = withPen(1)
  const m2 = withPen(2)
  const equivalent = withPen(1, 0.24)
  expect(m1.final(key, 'pen_')).toBeCloseTo(0.1)
  expect(equivalent.final(key, 'pen_')).toBeCloseTo(0.34)
  for (const hit of spears) {
    const target = `${hit}:standardDmg`
    const dmg = m2.formula(key, target)
    expect(dmg, hit).toBeGreaterThan(m1.formula(key, target))
    expect(dmg, hit).toBeCloseTo(equivalent.formula(key, target))
  }
})

it('keeps M2 off other hits, generic stats, Daze, Anomaly Buildup and teammates', () => {
  const m1 = withPen(1)
  const m2 = withPen(2)
  const excluded = [
    'BasicAttackFrostTippedSpear_0',
    'BasicAttackFrostTippedSpear_1',
    'BasicAttackFrostTippedSpear_2',
    'DashAttackWindchase_0',
    'SpecialAttackFrostflower_0',
    'QuickAssistIronSentinel_0',
    'DefensiveAssistDauntlessCold_0',
    'DefensiveAssistDauntlessCold_1',
    'DefensiveAssistDauntlessCold_2',
  ]
  const unchanged = (name: string) =>
    expect(m2.formula(key, name), name).toEqual(m1.formula(key, name))
  for (const hit of excluded) unchanged(`${hit}:standardDmg`)
  for (const hit of [...spears, ...excluded]) {
    unchanged(`${hit}:dazeBuildup`)
    unchanged(`${hit}:anomBuildup`)
  }
  unchanged('standardDmgInst')
  unchanged('anomalyDmgInst')
  for (const stat of ['pen_', 'pen', 'atk'] as const) {
    expect(m2.initial(key, stat)).toEqual(m1.initial(key, stat))
    expect(m2.final(key, stat)).toEqual(m1.final(key, stat))
  }
  expect(m2.final('Anby', 'pen_')).toEqual(m1.final('Anby', 'pen_'))
  const teammateHit = 'BasicAttackTurboVolt_0:standardDmg'
  expect(m2.formula('Anby', teammateHit)).toEqual(
    m1.formula('Anby', teammateHit)
  )
})
