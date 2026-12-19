import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { fireEvent, render, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { OptTargetSelectedLabel } from '../optTargetDisplay'
import { incompleteCharSheets } from './incompleteSheets'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Velina'
setupVelinaSheet([key, 'Piper'])

function sheet(
  mindscape: number,
  tint: number,
  update: SetConditionalFunc,
  eligible = false
) {
  const members = eligible ? ([key, 'Piper'] as const) : ([key] as const)
  const values = [
    {
      sheet: key,
      src: key,
      dst: null,
      condKey: 'chromaticTint',
      condValue: tint,
    },
  ]
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((member) =>
      withMember(
        member,
        ...charTagMapNodeEntries({
          ...initialCharacterData(member),
          promotion: 5,
          mindscape: member === key ? mindscape : 0,
          special: 1,
        })
      )
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    enemy.common.res_.fire.add(0.3),
    conditionalEntries(key, key, null)('chromaticTint', tint),
  ])
  const view = calc.withTag({ src: key, dst: key })
  const targets = view.listFormulas(own.listing.formulas)
  return {
    hit(index: number, dim = 'standardDmg') {
      const target = targets.find(
        ({ tag }) => tag.name === `SweepingCyclone_${index}` && tag.q === dim
      )
      if (!target) throw new Error(`Missing hit ${index} ${dim}`)
      return view.compute(target).val
    },
    content: <VelinaSheet calc={calc} values={values} update={update} />,
  }
}

it('distinguishes the Condensed Cyclone total from its parts on the sheet and in Optimize', () => {
  const view = render(sheet(0, 0, vi.fn()).content)
  const labels = ['Total (6 ticks and finisher)', 'Single tick', 'Finisher']
  labels.forEach((label, index) => {
    expect(view.getByText(label).closest('li')).toBeTruthy()
    const saved = render(
      <OptTargetSelectedLabel
        formulaRef={{
          sheet: key,
          name: `CondensedCyclone_${index}`,
          dim: 'standardDmg',
        }}
      />
    )
    expect(saved.container.textContent).toContain(label)
  })
})

it('explains the verified Lumiflux setup and contributor limits', () => {
  const view = render(sheet(0, 0, vi.fn(), true).content)
  expect(
    view.getByText(
      'Lumiflux Tint was verified with Remielle on Wind Attribute Flux at Special level 12. It deals damage without Daze or Anomaly Buildup.'
    )
  ).toBeTruthy()
  expect(
    view.getByText(
      'Vortex and Wind Abloom each use buildup from one agent at a time.'
    )
  ).toBeTruthy()
  expect(incompleteCharSheets.Velina).toBeUndefined()
})

it('locks one localized Tint and shows the same two hits as Optimize', () => {
  let tint = 0
  const update: SetConditionalFunc = (owner, name, src, dst, value) => {
    expect([owner, name, src, dst]).toEqual([key, 'chromaticTint', key, null])
    tint = value
  }
  const off = sheet(0, tint, update)
  const view = render(off.content)
  const wind = 'Sweeping Cyclone Wind Attribute Single-Hit'
  const converted = 'Sweeping Cyclone Attribute-Converted Single-Hit'
  expect(view.queryByText(converted)).toBeNull()
  fireEvent.click(view.getByRole('button', { name: 'Chromatic Tint (None)' }))
  expect(
    view.getAllByRole('menuitem').map((item) => item.textContent?.trim())
  ).toEqual(
    ['None', 'Fire', 'Ice', 'Electric', 'Physical', 'Ether', 'Lumiflux'].map(
      (label) => `Chromatic Tint (${label})`
    )
  )
  fireEvent.click(view.getByRole('menuitem', { name: 'Chromatic Tint (Fire)' }))
  const fire = sheet(0, tint, update)
  view.rerender(fire.content)
  expect(fire.hit(0)).toBe(off.hit(0))
  function row(title: string) {
    return within(view.getByText(title).closest('li')!)
  }
  expect(row(wind).getByText(fire.hit(0).toFixed(2))).toBeTruthy()
  expect(row(converted).getByText(fire.hit(1).toFixed(2))).toBeTruthy()
  expect(row(converted).queryByText('Anom')).toBeNull()
  const m2 = sheet(2, tint, update)
  view.rerender(m2.content)
  expect(
    row(converted).getByText(m2.hit(1, 'anomBuildup').toFixed(3))
  ).toBeTruthy()
  fireEvent.click(view.getByRole('button', { name: 'Chromatic Tint (Fire)' }))
  fireEvent.click(
    view.getByRole('menuitem', { name: 'Chromatic Tint (Lumiflux)' })
  )
  const lumiflux = sheet(2, tint, update)
  view.rerender(lumiflux.content)
  expect(row(wind).getByText(m2.hit(0).toFixed(2))).toBeTruthy()
  expect(row(converted).getByText(lumiflux.hit(1).toFixed(2))).toBeTruthy()
  expect(row(converted).queryByText('Anom')).toBeNull()
  expect(row(converted).queryByText('Daze')).toBeNull()
})

it('shows only the active Sweeping Cyclone bonuses from the Optimize hits', () => {
  const update = vi.fn<SetConditionalFunc>()
  const solo = sheet(0, 1, update)
  const view = render(solo.content)
  function check(label: string, value: string) {
    const row = view.getByText(label).closest('li')!
    expect(within(row).getByText(value)).toBeTruthy()
  }
  const daze = 'Sweeping Cyclone Daze Bonus'
  const buildup = 'Sweeping Cyclone Anomaly Buildup Bonus'
  check(daze, '0%')
  check(buildup, '0%')
  for (const mindscape of [0, 1, 2]) {
    const active = sheet(mindscape, 1, update, true)
    view.rerender(active.content)
    check(daze, mindscape ? '50%' : '30%')
    check(buildup, '15%')
    expect(
      active.hit(0, 'dazeBuildup') / solo.hit(0, 'dazeBuildup')
    ).toBeCloseTo(mindscape ? 1.5 : 1.3, 6)
    expect(
      active.hit(0, 'anomBuildup') / solo.hit(0, 'anomBuildup')
    ).toBeCloseTo(1.15, 6)
  }
})
