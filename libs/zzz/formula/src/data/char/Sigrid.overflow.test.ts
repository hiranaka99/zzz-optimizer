import { conditionalEntries, enemy, own, ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Sigrid'
const stages = [
  'BasicAttackConvergingSpear1stStage_0',
  'BasicAttackConvergingSpear2ndStage_0',
  'BasicAttackConvergingSpear3rdStage_0',
] as const

type Build = { overflow?: number; flat?: number; atk?: number; basic?: number }

function cast(
  mindscape: number,
  { overflow, flat = 0, atk = 0, basic = 1 }: Build = {}
) {
  const result = squad(
    [
      {
        key,
        mindscape,
        skills: { basic },
        conds: {
          aerialPatrolSpear: 1,
          skyKnight: 1,
          contamination: 1,
          ...(overflow === undefined ? {} : { overflow }),
        },
        stats: [
          ownBuff.combat.atk.add(atk),
          ownBuff.combat.flat_dmg.add(flat),
          ownBuff.combat.pen_.add(0.12),
          ...ownBuff.combat.dmg_.addWithDmgType('basic', 0.4),
        ],
      },
      { key: 'Anby' },
    ],
    [
      enemy.common.res_.ice.add(0.1),
      conditionalEntries('enemy', key, null)('isStunned', 1),
    ]
  )
  return {
    ...result,
    atk: result.final(key, 'atk'),
    hit: (name: string, dim = 'standardDmg') =>
      result.formula(key, `${name}:${dim}`),
  }
}

// ZZZ 3.4, HakushinData c89ce79, character/1591.json, Talent 1 and 6.
it('lists only unlocked finisher bonuses, even with a saved overflow', () => {
  const saved = { overflow: 1 }
  const bonuses = (mindscape: number) => {
    const view = cast(mindscape, saved).calc.withTag({ src: key, dst: key })
    return view
      .listFormulas(own.listing.buffs)
      .filter(({ tag }) => tag.sheet === key && tag.q === 'addlMult_')
      .map((bonus) => view.compute(bonus).val)
      .sort((a, b) => a - b)
  }
  expect(bonuses(0)).toEqual([])
  expect(bonuses(1)).toEqual([1])
  expect(bonuses(5)).toEqual([1])
  expect(bonuses(6)).toEqual([0.8, 0.9, 1, 1])
})

it('does not infer overflow from stage three when M1 unlocks', () => {
  const m1 = cast(1)
  const sameAtk = cast(0, { atk: m1.atk - cast(0).atk })
  expect(m1.hit(stages[2])).toBeCloseTo(sameAtk.hit(stages[2]))
})

it('adds one final ATK to each Converging Spear stage only after overflow from M1', () => {
  for (const mindscape of [0, 1, 5]) {
    const off = cast(mindscape)
    const on = cast(mindscape, { overflow: 1 })
    const expected = cast(mindscape, { flat: mindscape === 0 ? 0 : off.atk })
    expect(on.atk).toEqual(off.atk)
    for (const stage of stages)
      expect(on.hit(stage), `M${mindscape} ${stage}`).toBeCloseTo(
        expected.hit(stage)
      )
  }
})

it('keeps the saved cast repeatable and leaves buildup, other hits and teammates unchanged', () => {
  const baseline = cast(5)
  const saved = { overflow: 1 }
  const active = cast(6, saved)
  const reopened = cast(6, saved)
  for (const stage of stages) {
    expect(reopened.hit(stage)).toEqual(active.hit(stage))
    for (const dim of ['dazeBuildup', 'anomBuildup'])
      expect(active.hit(stage, dim)).toEqual(baseline.hit(stage, dim))
  }
  for (const hit of [
    'BasicAttackFrostTippedSpear_3',
    'ChainAttackEncroachingIce_0',
  ])
    expect(active.hit(hit)).toEqual(baseline.hit(hit))
  expect(active.formula(key, 'standardDmgInst')).toEqual(
    baseline.formula(key, 'standardDmgInst')
  )
  expect(active.formula('Anby', 'BasicAttackTurboVolt_0:standardDmg')).toEqual(
    baseline.formula('Anby', 'BasicAttackTurboVolt_0:standardDmg')
  )
})

it.each([
  { basic: 1, atk: 0 },
  { basic: 1, atk: 500 },
  { basic: 11, atk: 0 },
])(
  'adds the M6 finisher and pending overflow once at Basic $basic and +$atk combat ATK',
  (build) => {
    const baseline = cast(5, build)
    for (const [overflow, coefficients] of [
      [0, [0.8, 0.9, 1]],
      [1, [1.8, 1.9, 2]],
    ] as const) {
      const active = cast(6, { ...build, overflow })
      expect(active.atk).toEqual(baseline.atk)
      for (const [index, stage] of stages.entries()) {
        const expected = cast(5, {
          ...build,
          flat: baseline.atk * coefficients[index],
        })
        expect(active.hit(stage), stage).toBeCloseTo(expected.hit(stage))
      }
    }
  }
)
