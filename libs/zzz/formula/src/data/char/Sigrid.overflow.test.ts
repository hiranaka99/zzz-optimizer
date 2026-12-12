import { read } from '@genshin-optimizer/pando/engine'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  enemyDebuff,
  formulaCatalog,
  loadFormulaSheets,
  own,
  ownBuff,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '../..'

const key = 'Sigrid'
const members = [key, 'Anby'] as const
const stages = [
  'BasicAttackConvergingSpear1stStage_0',
  'BasicAttackConvergingSpear2ndStage_0',
  'BasicAttackConvergingSpear3rdStage_0',
] as const

beforeAll(async () => {
  await loadFormulaSheets(members, [])
})

function squad(
  mindscape: number,
  {
    overflow,
    flat = 0,
    atk = 0,
    basic = 1,
  }: {
    overflow?: number
    flat?: number
    atk?: number
    basic?: number
  } = {}
) {
  const agent = {
    level: 60,
    promotion: 5,
    potential: 0,
    core: 6,
    basic: 1,
    special: 1,
    dodge: 1,
    assist: 1,
    chain: 1,
  }
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...withMember(
      key,
      ...charTagMapNodeEntries({ ...agent, key, mindscape, basic }),
      ownBuff.combat.atk.add(atk),
      ownBuff.combat.flat_dmg.add(flat),
      ownBuff.combat.pen_.add(0.12),
      ...ownBuff.combat.dmg_.addWithDmgType('basic', 0.4)
    ),
    ...withMember(
      'Anby',
      ...charTagMapNodeEntries({ ...agent, key: 'Anby', mindscape: 0 })
    ),
    ...(overflow === undefined
      ? []
      : [conditionalEntries(key, key, null)('overflow', overflow)]),
    own.common.critMode.add('crit'),
    enemy.common.def.add(953),
    enemy.common.res_.ice.add(0.1),
    enemyDebuff.common.stun_.add(1.5),
    conditionalEntries('enemy', key, null)('isStunned', 1),
  ])
  const view = (src: (typeof members)[number]) =>
    calc.withTag({ src, dst: src })
  return {
    finisherBonuses: () =>
      view(key)
        .listFormulas(own.listing.buffs)
        .filter(({ tag }) => tag.sheet === key && tag.q === 'addlMult_')
        .map((bonus) => view(key).compute(bonus).val)
        .sort((a, b) => a - b),
    atk: view(key).compute(own.final.atk).val,
    hit: (
      name: string,
      dim = 'standardDmg',
      src: (typeof members)[number] = key
    ) =>
      view(src).compute(read(formulaCatalog[src]![name].dims[dim], undefined))
        .val,
  }
}

// ZZZ 3.4, HakushinData c89ce79, character/1591.json, Talent 1 and 6.
it('lists only unlocked finisher bonuses, even with a saved overflow', () => {
  const saved = { overflow: 1 }
  expect(squad(0, saved).finisherBonuses()).toEqual([])
  expect(squad(1, saved).finisherBonuses()).toEqual([1])
  expect(squad(5, saved).finisherBonuses()).toEqual([1])
  expect(squad(6, saved).finisherBonuses()).toEqual([0.8, 0.9, 1, 1])
})

it('does not infer overflow from stage three when M1 unlocks', () => {
  const m1 = squad(1)
  const sameAtk = squad(0, { atk: m1.atk - squad(0).atk })
  expect(m1.hit(stages[2])).toBeCloseTo(sameAtk.hit(stages[2]))
})

it('adds one final ATK to each Converging Spear stage only after overflow from M1', () => {
  for (const mindscape of [0, 1, 5]) {
    const off = squad(mindscape)
    const on = squad(mindscape, { overflow: 1 })
    const expected = squad(mindscape, { flat: mindscape === 0 ? 0 : off.atk })
    expect(on.atk).toEqual(off.atk)
    for (const stage of stages)
      expect(on.hit(stage), `M${mindscape} ${stage}`).toBeCloseTo(
        expected.hit(stage)
      )
  }
})

it('keeps the saved cast repeatable and leaves buildup, other hits and teammates unchanged', () => {
  const baseline = squad(5)
  const saved = { overflow: 1 }
  const active = squad(6, saved)
  const reopened = squad(6, saved)
  for (const stage of stages) {
    expect(reopened.hit(stage)).toEqual(active.hit(stage))
    for (const dim of ['dazeBuildup', 'anomBuildup'])
      expect(active.hit(stage, dim)).toEqual(baseline.hit(stage, dim))
  }
  for (const hit of [
    'BasicAttackFrostTippedSpear_3',
    'ChainAttackEncroachingIce_0',
    'standardDmgInst',
  ])
    expect(active.hit(hit)).toEqual(baseline.hit(hit))
  expect(active.hit('BasicAttackTurboVolt_0', 'standardDmg', 'Anby')).toEqual(
    baseline.hit('BasicAttackTurboVolt_0', 'standardDmg', 'Anby')
  )
})

it.each([
  { basic: 1, atk: 0 },
  { basic: 1, atk: 500 },
  { basic: 11, atk: 0 },
])(
  'adds the M6 finisher and pending overflow once at Basic $basic and +$atk combat ATK',
  (build) => {
    const baseline = squad(5, build)
    for (const [overflow, coefficients] of [
      [0, [0.8, 0.9, 1]],
      [1, [1.8, 1.9, 2]],
    ] as const) {
      const active = squad(6, { ...build, overflow })
      expect(active.atk).toEqual(baseline.atk)
      for (const [index, stage] of stages.entries()) {
        const expected = squad(5, {
          ...build,
          flat: baseline.atk * coefficients[index],
        })
        expect(active.hit(stage), stage).toBeCloseTo(expected.hit(stage))
      }
    }
  }
)
