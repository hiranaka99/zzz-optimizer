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

function squad(active: string[] = [], ...mates: CharacterKey[]) {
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
          mindscape: 0,
          potential: 0,
          core: 6,
          basic: 1,
          dodge: 1,
          assist: 1,
          special: 1,
          chain: 1,
        })
      )
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    ...active.map((name) =>
      conditionalEntries('Velina', 'Velina', null)(name, 1)
    ),
  ])
  function target(key: CharacterKey, name = 'anomalyBuildupInst') {
    const view = calc.withTag({ src: key, dst: key })
    const target = view
      .listFormulas(own.listing.formulas)
      .find(({ tag }) => tag.name === name)!
    return view.compute(target).val
  }
  function reductions(dst: CharacterKey) {
    const view = calc.withTag({ src: 'Velina', dst })
    return listTeammateTeamBuffReads(view, 'Velina', 0)
      .filter(({ tag }) => tag.q === 'anomBuildupRes_')
      .map((entry) => [entry.tag.attribute, view.compute(entry).val])
      .filter(([, value]) => value !== 0)
  }
  return { target, reductions }
}

it('reduces Wind buildup RES without changing damage or Electric buildup', () => {
  const { target: off } = squad([], 'Anby')
  const { target: wind } = squad(['cyclone_wind'], 'Anby')
  expect(off('Velina')).toBeGreaterThan(0)
  expect(wind('Velina') / off('Velina')).toBeCloseTo(1.07, 6)
  expect(wind('Anby')).toBe(off('Anby'))
  for (const name of ['standardDmgInst', 'anomalyDmgInst']) {
    expect(wind('Velina', name)).toBe(off('Velina', name))
  }
})

it('keeps M0 converted reductions active independently through a refresh and expiry', () => {
  const off = squad([], 'Anby')
  const wind = ['cyclone_wind', 'cyclone_electric']
  const electric = squad(wind, 'Anby')
  const refreshed = squad([...wind, 'cyclone_ice'], 'Anby')
  const expired = squad(['cyclone_wind', 'cyclone_ice'], 'Anby')
  expect(off.reductions('Anby')).toEqual([])
  expect(electric.target('Anby') / off.target('Anby')).toBeCloseTo(1.07, 6)
  expect(refreshed.target('Anby')).toBe(electric.target('Anby'))
  expect(refreshed.target('Velina')).toBe(electric.target('Velina'))
  expect(refreshed.reductions('Anby').sort()).toEqual([
    ['electric', -0.07],
    ['ice', -0.07],
    ['wind', -0.07],
  ])
  expect(expired.target('Anby')).toBe(off.target('Anby'))
  expect(expired.reductions('Anby').sort()).toEqual([
    ['ice', -0.07],
    ['wind', -0.07],
  ])
})

it('applies Tea Party once to each active reduction, including a teammate’s buildup', () => {
  const active = [
    'cyclone_wind',
    'cyclone_physical',
    'cyclone_ether',
    'cyclone_fire',
  ]
  for (const mates of [['Piper'], ['Roxy'], ['Piper', 'Roxy']] as const) {
    const off = squad([], ...mates)
    const on = squad(active, ...mates)
    for (const key of ['Velina', ...mates] as const) {
      expect(on.target(key) / off.target(key), key).toBeCloseTo(1.14, 6)
    }
    expect(on.reductions(mates[0]).sort()).toEqual([
      ['ether', -0.14],
      ['fire', -0.14],
      ['physical', -0.14],
      ['wind', -0.14],
    ])
  }
})
