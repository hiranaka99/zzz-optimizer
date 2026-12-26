import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { own } from '@genshin-optimizer/zzz/formula'
import { fireEvent, render, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { calc, type Setup } from '../formulaTestUtils'
import { Sheet, setupSheets } from './sheetTestUtils'

setupSheets('Velina', 'Anby', 'Piper')

const key = 'Velina'
function sheet(
  eligible: boolean,
  selections: Record<string, number>,
  update: SetConditionalFunc
) {
  const setup: Setup = {
    squad: eligible ? ['Anby', 'Piper'] : ['Anby'],
    conds: selections,
  }
  const squad = calc(key, setup)
  function buildup(src: 'Velina' | 'Anby') {
    const view = squad.withTag({ src, dst: src })
    const target = view
      .listFormulas(own.listing.formulas)
      .find(({ tag }) => tag.name === 'anomalyBuildupInst')!
    return view.compute(target).val
  }
  return {
    wind: buildup('Velina'),
    electric: buildup('Anby'),
    content: <Sheet agent={key} setup={setup} calc={squad} update={update} />,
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
