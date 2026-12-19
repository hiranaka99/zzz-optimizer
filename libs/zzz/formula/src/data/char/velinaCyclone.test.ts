import { detach, read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { beforeAll, expect, it } from 'vitest'
import {
  charTagMapNodeEntries,
  conditionalEntries,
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

beforeAll(async () => {
  await loadFormulaSheets(['Velina', 'Anby', 'Piper', 'Roxy'], [])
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
  critMode = 'nonCrit' as 'nonCrit' | 'crit',
  mates = [] as CharacterKey[],
  extras = [] as TagMapNodeEntries,
} = {}) {
  const members: CharacterKey[] = ['Velina', ...mates]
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
    expect(base.hit(converted) / base.atk).toBeCloseTo(0.975, 6)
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

it('does not turn a sixth saved choice into an ordinary Tint', () => {
  const unknown = squad({ tint: 6, mindscape: 2 })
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
