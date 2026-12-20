import { detach, read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  discTagMapNodeEntries,
  enemy,
  loadFormulaSheets,
  own,
  ownBuff,
  type TagMapNodeEntries,
  teamData,
  toTag,
  withMember,
  zzzCalculatorWithEntries,
} from '../..'
import type { CritMode } from './testSquad'

beforeAll(async () => {
  await loadFormulaSheets(
    ['Velina', 'Anby', 'Piper', 'Roxy', 'Remielle', 'Miyabi'],
    []
  )
})

const wind = 'SweepingCyclone_0'
const converted = 'SweepingCyclone_1'
const total = 'CondensedCyclone_0'
const tick = 'CondensedCyclone_1'
const finisher = 'CondensedCyclone_2'

function squad({
  tint = 0,
  mindscape = 0,
  special = 1,
  critMode = 'nonCrit' as CritMode,
  mates = [] as CharacterKey[],
  extras = [] as TagMapNodeEntries,
} = {}) {
  const members: CharacterKey[] = [...mates, 'Velina']
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((key) =>
      withMember(
        key,
        ...charTagMapNodeEntries({
          key,
          level: 60,
          promotion: 5,
          potential: 0,
          core: 6,
          basic: 1,
          dodge: 1,
          special,
          assist: 1,
          chain: 1,
          mindscape: key === 'Velina' ? mindscape : 0,
        })
      )
    ),
    own.common.critMode.add(critMode),
    enemy.common.unstun_.add(1),
    ...extras,
    conditionalEntries('Velina', 'Velina', null)('chromaticTint', tint),
  ]).withTag({ src: 'Velina', dst: 'Velina' })
  const targets = calc.listFormulas(own.listing.formulas)
  function hit(name: string, dim = 'standardDmg') {
    const target = targets.find(({ tag }) => tag.name === name && tag.q === dim)
    if (!target) throw new Error(`Missing ${name} ${dim}`)
    return calc.compute(target).val
  }
  function saved(dim: string) {
    const tag = toTag({ sheet: 'Velina', name: converted, dim })
    if (!tag) throw new Error(`Missing saved target ${dim}`)
    return calc.compute(read(tag)).val
  }
  function anomaly(member: CharacterKey) {
    const view = calc.withTag({ src: member, dst: member })
    const target = view
      .listFormulas(own.listing.formulas)
      .find(({ tag }) => tag.name === 'anomalyDmgInst')!
    return view.compute(target).val
  }
  function optimized(name = converted) {
    const tag = toTag({ sheet: 'Velina', name, dim: 'standardDmg' })!
    const [target] = detach(
      [read({ ...tag, src: 'Velina', dst: 'Velina' })],
      calc,
      () => undefined
    )
    return calc.compute(target).val
  }
  return {
    calc,
    hit,
    saved,
    targets,
    anomaly,
    optimized,
    atk: calc.compute(own.final.atk).val,
  }
}

// 3.4 row 1561021 and the observed four-tick finisher at Special 12.
// https://github.com/hiranaka99/zzz-optimizer/issues/278#issuecomment-7871199967
it('includes six Wind ticks and one finisher in the Condensed Cyclone total', () => {
  const { hit, atk, targets } = squad({ special: 12 })
  expect(hit(tick) / atk).toBeCloseTo(0.0655, 6)
  expect(hit(finisher) / atk).toBeCloseTo(0.262, 6)
  expect(hit(total) / atk).toBeCloseTo(0.655, 6)
  expect(6 * hit(tick) + hit(finisher)).toBeCloseTo(hit(total), 6)
  for (const name of [tick, finisher]) {
    const hits = targets.filter(({ tag }) => tag.name === name)
    expect(hits.map(({ tag }) => [tag.q, tag.attribute])).toEqual([
      ['standardDmg', 'wind'],
    ])
  }
})

it('keeps the Condensed total and both direct hits selectable in Optimize independently of Abloom', () => {
  const event = conditionalEntries('Velina', 'Velina', null)('windAbloom', 1)
  const windState = conditionalEntries(
    'anomaly',
    'Velina',
    null
  )('windswept', 1)
  const withoutWindswept = squad({ extras: [event] })
  const withoutAbloomEvent = squad({ extras: [windState] })
  const active = squad({ extras: [windState, event] })
  const crit = squad({ extras: [windState, event], critMode: 'crit' })
  for (const name of [total, tick, finisher]) {
    expect(withoutWindswept.optimized(name)).toBeGreaterThan(0)
    expect(active.optimized(name)).toBeCloseTo(withoutAbloomEvent.hit(name), 6)
    expect(crit.optimized(name)).toBeGreaterThan(active.optimized(name))
    expect(crit.optimized(name)).toBeCloseTo(crit.hit(name), 6)
  }
  expect(
    withoutWindswept.targets.some(({ tag }) => tag.name === 'windAbloomDmg')
  ).toBe(false)
  const abloom = active.hit('windAbloomDmg', 'derivedDmg')
  expect(abloom).toBeGreaterThan(0)
  expect(crit.hit('windAbloomDmg', 'derivedDmg')).toBe(abloom)
})

// #141, CNPRODWin3.4.0, skill rows 1561007 and 1561020. No Windbite spend.
it('keeps only the Wind tick before Chromatic Tint, including Eye of the Storm', () => {
  const { hit, saved, targets, atk } = squad()
  expect(hit(wind) / atk).toBeCloseTo(0.39, 6)
  expect(hit(wind, 'dazeBuildup')).toBeCloseTo(70.95, 6)
  // 45 raw buildup at 112 Anomaly Mastery, in the calculator's /100 units.
  expect(hit(wind, 'anomBuildup')).toBeCloseTo(0.504, 6)
  expect(targets.filter(({ tag }) => tag.name === converted)).toHaveLength(0)
  for (const dim of ['standardDmg', 'dazeBuildup', 'anomBuildup'])
    expect(saved(dim)).toBe(0)
})

it.each([
  ['fire', 1],
  ['ice', 2],
  ['electric', 3],
  ['physical', 4],
  ['ether', 5],
] as const)(
  'uses only %s bonuses and RES for the converted hit and preserves the saved target',
  (attribute, tint) => {
    const base = squad({ tint })
    const bonus = squad({
      tint,
      extras: withMember('Velina', ownBuff.initial.dmg_[attribute].add(0.2)),
    })
    const resist = squad({
      tint,
      extras: [enemy.common.res_[attribute].add(0.3)],
    })
    expect(base.hit(converted) / base.atk).toBeCloseTo(0.195, 6)
    expect(base.hit(converted, 'dazeBuildup')).toBe(0)
    expect(bonus.hit(converted) / base.hit(converted)).toBeCloseTo(1.2, 6)
    expect(resist.hit(converted) / base.hit(converted)).toBeCloseTo(0.7, 6)
    for (const active of [base, bonus, resist]) {
      expect(active.hit(wind) / base.atk).toBeCloseTo(0.39, 6)
      expect(active.saved('standardDmg')).toBe(active.hit(converted))
      expect(active.optimized()).toBeCloseTo(active.hit(converted), 6)
    }
  }
)

// Row 1561020 × 0.2, the game's single-hit description, at every level.
// https://github.com/hiranaka99/zzz-optimizer/issues/271#issuecomment-7891444823
it.each([
  [1, 0.195],
  [12, 0.3908],
  [16, 0.462],
])(
  'scales the ordinary Tint hit at Special %i to %f ATK',
  (special, multiplier) => {
    for (const tint of [1, 2, 3, 4, 5]) {
      const { hit, saved, optimized, atk } = squad({ tint, special })
      expect(hit(converted) / atk).toBeCloseTo(multiplier, 9)
      expect(saved('standardDmg')).toBe(hit(converted))
      expect(optimized()).toBeCloseTo(hit(converted), 6)
    }
  }
)

// 3.4 Ice Tint at Special 12 against Lv. 10 Tyrfing (Ice RES −20%, DEF
// below PEN), M0 Velina and Miyabi, panel ATK 1,646, two-piece Wuthering
// Salon. Ice Contamination's ×1.10 is lost when Sweeping reapplies Windswept,
// while the Wind tick keeps it. Displayed numbers round up.
// https://github.com/hiranaka99/zzz-optimizer/issues/271#issuecomment-7891444823
describe.each([
  ['nonCrit', 'ice', 850, 1566],
  ['crit', 'ice', 1315, 2424],
  ['nonCrit', 'none', 772, 1566],
] as const)(
  'with the Ice Tint capture on %s and %s Contamination',
  (critMode, contaminated, tintDmg, windDmg) => {
    let capture: ReturnType<typeof squad>
    beforeAll(() => {
      const mates: CharacterKey[] = ['Miyabi']
      capture = squad({
        tint: 2,
        special: 12,
        critMode,
        mates,
        extras: [
          conditionalEntries('anomaly', 'Velina', null)('windswept', 1),
          ...(contaminated === 'ice'
            ? [
                conditionalEntries(
                  'anomaly',
                  'Velina',
                  null
                )('contaminatedAttribute', 2),
              ]
            : []),
          enemy.common.def.add(67.68),
          enemy.common.res_.ice.add(-0.2),
          ...withMember(
            'Velina',
            ownBuff.combat.atk.add(1646 - squad({ mates }).atk),
            ownBuff.initial.pen.add(72),
            ownBuff.initial.crit_dmg_.add(0.548 - 0.5),
            ownBuff.initial.dmg_.wind.add(0.1)
          ),
        ],
      })
    })

    it('matches the displayed Ice and Wind hits without rounding the model', () => {
      const { hit, saved, optimized, atk } = capture
      expect(atk).toBe(1646)
      const ice = 1646 * 0.3908 * 1.2 * (contaminated === 'ice' ? 1.1 : 1)
      expect(hit(converted)).toBeCloseTo(
        critMode === 'crit' ? ice * 1.548 : ice,
        6
      )
      expect(Math.ceil(hit(converted))).toBe(tintDmg)
      expect(Math.ceil(hit(wind))).toBe(windDmg)
      expect(saved('standardDmg')).toBe(hit(converted))
      expect(optimized()).toBeCloseTo(hit(converted), 6)
      expect(hit(converted, 'dazeBuildup')).toBe(0)
    })
  }
)

it.each([1, 2, 3, 4, 5])(
  'unlocks only buildup at M2 for solo Tint %i',
  (tint) => {
    const before = squad({ tint, mindscape: 1 })
    const after = squad({ tint, mindscape: 2 })
    expect(before.saved('anomBuildup')).toBe(0)
    expect(
      before.targets.some(
        ({ tag }) => tag.name === converted && tag.q === 'anomBuildup'
      )
    ).toBe(false)
    // 112.5 raw × 112 Mastery in the same units as the Wind tick.
    expect(after.hit(converted, 'anomBuildup')).toBeCloseTo(1.26, 6)
    expect(after.saved('anomBuildup')).toBe(after.hit(converted, 'anomBuildup'))
    expect(after.hit(converted)).toBe(before.hit(converted))
    expect(after.hit(wind, 'anomBuildup')).toBeCloseTo(0.504, 6)
    expect(after.anomaly('Velina')).toBe(before.anomaly('Velina'))
  }
)

it('keeps Physical Anomaly damage with Piper when Velina adds converted buildup', () => {
  const off = squad({ mindscape: 2, mates: ['Piper'] })
  const tinted = squad({ mindscape: 2, mates: ['Piper'], tint: 4 })
  expect(tinted.hit(converted, 'anomBuildup')).toBeGreaterThan(0)
  expect(off.anomaly('Piper')).toBeGreaterThan(0)
  expect(tinted.anomaly('Piper')).toBe(off.anomaly('Piper'))
  expect(tinted.anomaly('Velina')).toBe(off.anomaly('Velina'))
})

it('applies Tea Party and M1 Daze once, only on Sweeping Cyclone', () => {
  for (const mindscape of [0, 1]) {
    const solo = squad({ mindscape, special: 12 })
    expect(solo.hit(wind, 'dazeBuildup') * 10).toBeCloseTo(1068.98, 6)
    for (const mates of [
      ['Anby'],
      ['Roxy'],
      ['Piper'],
      ['Roxy', 'Piper'],
    ] as CharacterKey[][]) {
      const team = squad({ mindscape, special: 12, mates })
      const expected =
        mates[0] === 'Anby' ? 1068.98 : mindscape ? 1603.47 : 1389.674
      expect(team.hit(wind, 'dazeBuildup') * 10).toBeCloseTo(expected, 6)
      for (const name of [
        'CondensedCyclone_0',
        'EXSpecialAttackWindShearEyeOfTheStorm_0',
        'EXSpecialAttackWindShearPurifyingRise_0',
      ]) {
        expect(team.hit(name, 'dazeBuildup')).toBe(
          solo.hit(name, 'dazeBuildup')
        )
      }
    }
  }
})

it('adds Tea Party buildup only to Sweeping hits without an enemy reduction', () => {
  const solo = squad({ tint: 4, mindscape: 2 })
  const eligible = squad({ tint: 4, mindscape: 2, mates: ['Piper'] })
  for (const name of [wind, converted]) {
    expect(
      eligible.hit(name, 'anomBuildup') / solo.hit(name, 'anomBuildup')
    ).toBeCloseTo(1.15, 6)
  }
  for (const name of [
    'CondensedCyclone_0',
    'EXSpecialAttackWindShearEyeOfTheStorm_0',
    'EXSpecialAttackWindShearPurifyingRise_0',
  ]) {
    expect(eligible.hit(name, 'anomBuildup')).toBe(
      solo.hit(name, 'anomBuildup')
    )
  }
})

// 3.4, Remielle on Wind Attribute Flux against Lv. 10 Tyrfing.
// https://github.com/hiranaka99/zzz-optimizer/issues/277#issuecomment-7871704014
it.each([
  ['nonCrit', 5445, 2347],
  ['crit', 8951, 3858],
] as const)(
  'matches the captured Wind and Lumiflux hits on %s',
  (critMode, windDmg, tintDmg) => {
    const mates: CharacterKey[] = ['Remielle']
    const { hit, saved, optimized } = squad({
      tint: 6,
      special: 12,
      critMode,
      mates,
      extras: [
        conditionalEntries('anomaly', 'Velina', null)('windswept', 1),
        enemy.common.def.add(67.68),
        ...withMember(
          'Velina',
          ownBuff.combat.atk.add(3430 - squad({ mates }).atk),
          ownBuff.initial.enerRegen.add(2.88 - 1.2),
          ownBuff.initial.pen.add(27),
          ownBuff.initial.crit_dmg_.add(0.644 - 0.5),
          ownBuff.initial.dmg_.wind.add(0.1),
          ownBuff.combat.common_dmg_.add(0.18 + 0.3)
        ),
      ],
    })
    expect(Math.round(hit(wind))).toBe(windDmg)
    expect(Math.round(hit(converted))).toBe(tintDmg)
    expect(saved('standardDmg')).toBe(hit(converted))
    expect(optimized()).toBeCloseTo(hit(converted), 6)
  }
)

it('lists only Lumiflux damage even with Tea Party, M1 and M2 active', () => {
  const { calc, hit, targets, saved, atk } = squad({
    tint: 6,
    mindscape: 2,
    mates: ['Remielle'],
  })
  expect(hit(converted) / atk).toBeCloseTo(0.195, 6)
  expect(targets.filter(({ tag }) => tag.name === converted)).toHaveLength(1)
  expect(saved('dazeBuildup')).toBe(0)
  expect(saved('anomBuildup')).toBe(0)
  const tint = calc.withTag({ name: converted, attribute: 'lumiflux' })
  expect(tint.compute(own.final.dazeInc_).val).toBe(0)
  expect(tint.compute(own.final.anomBuildup_).val).toBe(0)
})

it('ignores unknown saved Tint choices', () => {
  const unknown = squad({ tint: 7, mindscape: 2 })
  expect(unknown.targets.some(({ tag }) => tag.name === converted)).toBe(false)
  expect(unknown.saved('standardDmg')).toBe(0)
  expect(unknown.saved('anomBuildup')).toBe(0)
})

it('applies an independently active Fire reduction only to Fire buildup', () => {
  const fire = conditionalEntries('Velina', 'Velina', null)('cyclone_fire', 1)
  for (const mates of [[], ['Piper']] as CharacterKey[][]) {
    const options = { mindscape: 2, mates, tint: 1 }
    const baseline = squad(options)
    const reduced = squad({ ...options, extras: [fire] })
    const ice = squad({ ...options, tint: 2, extras: [fire] })
    const base = baseline.hit(converted, 'anomBuildup')
    expect(reduced.hit(converted, 'anomBuildup') / base).toBeCloseTo(
      mates.length ? 1.14 : 1.07,
      6
    )
    expect(ice.hit(converted, 'anomBuildup')).toBe(base)
    expect(reduced.hit(wind, 'anomBuildup')).toBe(
      baseline.hit(wind, 'anomBuildup')
    )
  }
})

// 3.4 manual Eye of the Storm on Lv. 10 Hati (DEF 101.52, Wind RES 0%), M0
// Velina at Special 12 and Core F. Hormone Punk's 25% ATK expired mid-summon
// and both Wind ticks fell to 80%, so they read live ATK, not a snapshot.
// The model sits under 1 below each displayed tick. Whole-number ATK display
// or in-game rounding could explain it; which one is unresolved. The 1.25x
// ratio between the two states is exact. Yanagi was on the team but never
// attacked, so the test omits that agent.
// https://github.com/hiranaka99/zzz-optimizer/issues/275#issuecomment-7890088812
it.each([
  ['nonCrit', 2035, 1628],
  ['crit', 3443, 2754],
] as const)(
  'scales %s Wind ticks with live ATK when Hormone Punk expires mid-Cyclone',
  (critMode, early, late) => {
    const sets = discTagMapNodeEntries(
      {},
      { HormonePunk: 4, WutheringSalon: 2 }
    )
    const baseline = squad({ extras: withMember('Velina', ...sets) })
    const initialAtk = baseline.calc.compute(own.initial.atk).val
    const withHormonePunk = (active: 0 | 1) =>
      squad({
        special: 12,
        critMode,
        extras: [
          enemy.common.def.add(101.52),
          conditionalEntries(
            'HormonePunk',
            'Velina',
            null
          )('entering_combat', active),
          ...withMember(
            'Velina',
            ...sets,
            ownBuff.initial.atk.add(1829 - initialAtk),
            ownBuff.initial.enerRegen.add(1.92 - 1.2),
            ownBuff.initial.pen.add(18),
            ownBuff.initial.crit_dmg_.add(0.692 - 0.5)
          ),
        ],
      })
    const buffed = withHormonePunk(1)
    const expired = withHormonePunk(0)
    expect(buffed.atk).toBeCloseTo(2286.25, 6)
    expect(expired.atk).toBe(1829)
    for (const [state, displayed] of [
      [buffed, early],
      [expired, late],
    ] as const) {
      expect(Math.ceil(state.hit(wind))).toBe(displayed)
      expect(state.optimized(wind)).toBeCloseTo(state.hit(wind), 6)
    }
    expect(buffed.hit(wind) / expired.hit(wind)).toBeCloseTo(1.25, 9)
  }
)

// 3.4 paired captures: four-piece Chaos Jazz's off-field EX Special bonus
// raised the direct Eye of the Storm hit but left Condensed ticks and
// finisher, Sweeping Wind, Ice Tint, Lumiflux Tint and Miyabi's Frost Vortex
// unchanged. Ice is the only ordinary Tint measured; the others share its
// saved target.
// https://github.com/hiranaka99/zzz-optimizer/issues/274#issuecomment-7890421022
// https://github.com/hiranaka99/zzz-optimizer/issues/274#issuecomment-7890504877
describe.each([
  ['Ice', 2],
  ['Lumiflux', 6],
] as const)('with %s Tint and four-piece Chaos Jazz', (_, tint) => {
  const discs = withMember(
    'Velina',
    ...discTagMapNodeEntries({}, { ChaosJazz: 4 })
  )
  const withChaosJazzOffField = (active: 0 | 1) =>
    squad({
      tint,
      special: 12,
      mates: ['Miyabi'],
      extras: [
        ...discs,
        conditionalEntries('anomaly', 'Velina', null)('windswept', 1),
        conditionalEntries(
          'anomaly',
          'Miyabi',
          null
        )('vortexWindsweptFirst', 1),
        conditionalEntries('Velina', 'Velina', null)('windAbloom', 1),
        conditionalEntries(
          'ChaosJazz',
          'Velina',
          null
        )('while_off_field', active),
      ],
    })
  let off: ReturnType<typeof squad>
  let on: ReturnType<typeof squad>
  beforeAll(() => {
    off = withChaosJazzOffField(0)
    on = withChaosJazzOffField(1)
  })
  const eye = 'EXSpecialAttackWindShearEyeOfTheStorm_0'

  it('applies the EX Special bonus to the direct Eye of the Storm hit', () => {
    expect(on.hit(eye) / off.hit(eye)).toBeCloseTo(1.2, 6)
    expect(on.optimized(eye)).toBeCloseTo(on.hit(eye), 6)
  })

  it.each([wind, converted, total, tick, finisher])(
    'leaves %s unchanged in the calculator and Optimize',
    (name) => {
      expect(on.hit(name)).toBe(off.hit(name))
      expect(on.optimized(name)).toBeCloseTo(off.hit(name), 6)
    }
  )

  it.each([
    ['windAbloomDmg', 'derivedDmg'],
    ['vortexDmgInst_frost', 'anomalyDmg'],
  ])('leaves %s separate from the Cyclone classification', (name, dim) => {
    expect(off.hit(name, dim)).toBeGreaterThan(0)
    expect(on.hit(name, dim)).toBe(off.hit(name, dim))
  })
})

// The captures show only that the Cyclone hits are not EX. The regular
// Special label follows Prydwen's and Mobalytics' Specials sections; this
// guards that generic Special bonuses still reach every hit.
// https://www.prydwen.gg/zenless/characters/velina
// https://mobalytics.gg/zzz/builds/velina-build-guide
describe.each([
  ['Special damage type', ownBuff.combat.dmg_.addWithDmgType('special', 0.2)],
  [
    'Special skill type',
    ownBuff.combat.dmg_.addWithSkillType('specialSkill', 0.2),
  ],
])('with a %s bonus', (_, bonus) => {
  it.each([
    [wind, 0],
    [converted, 2],
    [converted, 6],
    [total, 0],
    [tick, 0],
    [finisher, 0],
  ])('applies it to %s with Tint %i', (name, tint) => {
    const base = squad({ tint })
    const buffed = squad({ tint, extras: withMember('Velina', ...bonus) })
    expect(buffed.hit(name) / base.hit(name)).toBeCloseTo(1.2, 6)
    expect(buffed.optimized(name)).toBeCloseTo(buffed.hit(name), 6)
  })
})
