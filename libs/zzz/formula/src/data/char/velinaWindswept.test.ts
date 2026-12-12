import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { beforeAll, expect, it } from 'vitest'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  listTeammateTeamBuffReads,
  loadFormulaSheets,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '../..'

beforeAll(async () => {
  await loadFormulaSheets(['Velina', 'Anby', 'Piper', 'Roxy'], [])
})

function squad(mindscape: number, ...mates: CharacterKey[]) {
  return buildSquad(mindscape, ['Velina', ...mates])
}

function buildSquad(
  mindscape: number,
  members: CharacterKey[],
  windsweptSources: CharacterKey[] = []
) {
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
          special: 1,
          assist: 1,
          chain: 1,
          mindscape: key === 'Velina' ? mindscape : 0,
        })
      )
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
    enemy.common.unstun_.add(1),
    enemy.common.res_.wind.add(0.3),
    ...windsweptSources.map((src) =>
      conditionalEntries('anomaly', src, null)('windswept', 1)
    ),
  ])
  function targetValue(key: CharacterKey, name: string) {
    const view = calc.withTag({ src: key, dst: key })
    const target = view
      .listFormulas(own.listing.formulas)
      .find(({ tag }) => tag.name === name)!
    return view.compute(target).val
  }
  const windswept = (key: CharacterKey = 'Velina') =>
    targetValue(key, 'anomalyDmgInst')
  return { calc, windswept, targetValue }
}

it('applies Tea Party Etiquette once when another agent is Anomaly or Wind', () => {
  const solo = squad(0).windswept()
  expect(solo).toBeGreaterThan(0)
  expect(squad(0, 'Anby').windswept()).toBeCloseTo(solo, 6)
  expect(squad(0, 'Piper').windswept() / solo).toBeCloseTo(1.1, 6)
  expect(squad(0, 'Roxy').windswept() / solo).toBeCloseTo(1.1, 6)
  expect(squad(0, 'Piper', 'Roxy').windswept() / solo).toBeCloseTo(1.1, 6)
  expect(squad(0, 'Roxy').windswept('Roxy')).toEqual(
    buildSquad(0, ['Roxy']).windswept('Roxy')
  )
})

it('upgrades only Velina’s eligible Windswept to 25% at M2', () => {
  const m1 = squad(1, 'Roxy')
  const m2 = squad(2, 'Roxy')
  const bonus = own.final.buff_.withTag({
    attribute: 'wind',
    damageType1: 'anomaly',
  })
  expect(
    m2.calc.withTag({ src: 'Velina', dst: 'Velina' }).compute(bonus).val
  ).toBeCloseTo(0.25, 6)
  expect(m2.calc.withTag({ src: 'Roxy', dst: 'Roxy' }).compute(bonus).val).toBe(
    0
  )
  expect(m1.windswept() / squad(1).windswept()).toBeCloseTo(1.1, 6)
  expect(m2.windswept() / squad(2).windswept()).toBeCloseTo(1.25, 6)
  expect(squad(2, 'Anby').windswept()).toEqual(squad(1, 'Anby').windswept())
  expect(m2.windswept('Roxy')).toEqual(m1.windswept('Roxy'))
})

it('shares a single Windswept state across Velina and Roxy without stacking their effects', () => {
  const members: CharacterKey[] = ['Velina', 'Roxy']
  const off = squad(2, 'Roxy')
  const on = buildSquad(2, members, ['Velina'])
  const roxy = buildSquad(2, members, ['Roxy'])
  const both = buildSquad(2, members, members)
  for (const key of members) {
    expect(on.targetValue(key, 'standardDmgInst')).toBeGreaterThan(
      off.targetValue(key, 'standardDmgInst')
    )
    for (const active of [roxy, both]) {
      expect(active.targetValue(key, 'standardDmgInst')).toEqual(
        on.targetValue(key, 'standardDmgInst')
      )
      expect(active.windswept(key)).toEqual(on.windswept(key))
    }
  }
})

it('ignores 20 points of Wind RES for squad Wind Anomalies from M1, even without Tea Party', () => {
  // 30% Wind RES gives a 0.70 multiplier before M1 and 0.90 after it.
  expect(squad(1).windswept() / squad(0).windswept()).toBeCloseTo(0.9 / 0.7, 6)
  const base = squad(0, 'Roxy', 'Piper')
  const active = squad(1, 'Roxy', 'Piper')
  for (const key of ['Velina', 'Roxy'] as const) {
    expect(active.windswept(key) / base.windswept(key)).toBeCloseTo(
      0.9 / 0.7,
      6
    )
    for (const name of [
      'standardDmgInst',
      'anomalyBuildupInst',
      'disorderDmgInst_wind',
    ]) {
      expect(base.targetValue(key, name)).toBeGreaterThan(0)
      expect(active.targetValue(key, name)).toEqual(base.targetValue(key, name))
    }
  }
  expect(active.targetValue('Piper', 'anomalyDmgInst')).toEqual(
    base.targetValue('Piper', 'anomalyDmgInst')
  )
  for (const [mindscape, { calc }] of [base, active].entries()) {
    const view = calc.withTag({ src: 'Velina', dst: 'Roxy' })
    const listed = listTeammateTeamBuffReads(view, 'Velina', mindscape).filter(
      ({ tag }) => tag.q === 'resIgn_' && tag.attribute === 'wind'
    )
    expect(listed.map((entry) => view.compute(entry).val)).toEqual(
      mindscape ? [0.2] : []
    )
  }
})
