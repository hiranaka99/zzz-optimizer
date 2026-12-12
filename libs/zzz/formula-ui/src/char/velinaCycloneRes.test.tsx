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
import { expect, it } from 'vitest'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

setupVelinaSheet(['Velina', 'Anby', 'Piper'])

const key = 'Velina'
function sheet(
  eligible: boolean,
  selections: Record<string, number>,
  update: SetConditionalFunc
) {
  const members = eligible
    ? ([key, 'Anby', 'Piper'] as const)
    : ([key, 'Anby'] as const)
  const values = Object.entries(selections).map(([condKey, condValue]) => ({
    sheet: key,
    src: key,
    dst: null,
    condKey,
    condValue,
  }))
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((member) =>
      withMember(
        member,
        ...charTagMapNodeEntries({
          ...initialCharacterData(member),
          promotion: 5,
          mindscape: 0,
        })
      )
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    ...values.map(({ condKey, condValue }) =>
      conditionalEntries(key, key, null)(condKey, condValue)
    ),
  ])
  function buildup(src: 'Velina' | 'Anby') {
    const view = calc.withTag({ src, dst: src })
    const target = view
      .listFormulas(own.listing.formulas)
      .find(({ tag }) => tag.name === 'anomalyBuildupInst')!
    return view.compute(target).val
  }
  return {
    wind: buildup('Velina'),
    electric: buildup('Anby'),
    content: <VelinaSheet calc={calc} values={values} update={update} />,
  }
}

it('shows only active Sweeping Cyclone reductions and matches Optimize after a squad change', () => {
  const selections: Record<string, number> = {}
  const update: SetConditionalFunc = (owner, name, src, dst, value) => {
    expect([owner, src, dst]).toEqual([key, key, null])
    selections[name] = value
  }
  const off = sheet(false, selections, update)
  const view = render(off.content)
  function show(eligible = false) {
    const next = sheet(eligible, selections, update)
    view.rerender(next.content)
    return next
  }
  function toggle(attribute: string) {
    const name = `Sweeping Cyclone hit with ${attribute} in the last 35s`
    fireEvent.click(view.getByRole('button', { name }))
    return show()
  }
  function expectField(attribute: string, value: string) {
    const row = view
      .getByText(`Enemy ${attribute} Anomaly Buildup RES`)
      .closest('li')!
    expect(within(row).getByText(value)).toBeTruthy()
  }

  expect(view.queryByText('Enemy Wind Anomaly Buildup RES')).toBeNull()
  const wind = toggle('Wind')
  expectField('Wind', '-7.0%')
  expect(wind.wind / off.wind).toBeCloseTo(1.07, 6)
  expect(wind.electric).toBe(off.electric)
  const both = toggle('Electric')
  expectField('Electric', '-7.0%')
  expect(both.electric / off.electric).toBeCloseTo(1.07, 6)
  const teaParty = show(true)
  expectField('Wind', '-14.0%')
  expectField('Electric', '-14.0%')
  expect(teaParty.electric / off.electric).toBeCloseTo(1.14, 6)
  show()
  expectField('Wind', '-7.0%')
  const expired = toggle('Electric')
  expect(view.queryByText('Enemy Electric Anomaly Buildup RES')).toBeNull()
  expect(expired.electric).toBe(off.electric)
  expect(expired.wind).toBe(wind.wind)
  for (const attribute of ['Fire', 'Ice', 'Physical', 'Ether']) {
    toggle(attribute)
    expectField(attribute, '-7.0%')
  }
  expect(
    view.queryByRole('button', { name: /Sweeping Cyclone.*Lumiflux/ })
  ).toBeNull()
})
