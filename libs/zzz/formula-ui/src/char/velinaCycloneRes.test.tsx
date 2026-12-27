import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { fireEvent, render, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Sheet, setupSheets } from './sheetTestUtils'

setupSheets('Velina', 'Anby', 'Piper')

const key = 'Velina'
it('shows only active Sweeping Cyclone reductions as the squad changes', () => {
  const selections: Record<string, number> = {}
  const update: SetConditionalFunc = (owner, name, src, dst, value) => {
    expect([owner, src, dst]).toEqual([key, key, null])
    selections[name] = value
  }
  const sheet = (eligible = false) => (
    <Sheet
      agent={key}
      setup={{
        squad: eligible ? ['Anby', 'Piper'] : ['Anby'],
        conds: selections,
      }}
      update={update}
    />
  )
  const view = render(sheet())
  const show = (eligible = false) => view.rerender(sheet(eligible))
  function toggle(attribute: string) {
    const name = `Sweeping Cyclone hit with ${attribute} in the last 35s`
    fireEvent.click(view.getByRole('button', { name }))
    show()
  }
  function expectField(attribute: string, value: string) {
    const row = view
      .getByText(`Enemy ${attribute} Anomaly Buildup RES`)
      .closest('li')!
    expect(within(row).getByText(value)).toBeTruthy()
  }

  expect(view.queryByText('Enemy Wind Anomaly Buildup RES')).toBeNull()
  toggle('Wind')
  expectField('Wind', '-7.0%')
  toggle('Electric')
  expectField('Electric', '-7.0%')
  show(true)
  expectField('Wind', '-14.0%')
  expectField('Electric', '-14.0%')
  show()
  expectField('Wind', '-7.0%')
  toggle('Electric')
  expect(view.queryByText('Enemy Electric Anomaly Buildup RES')).toBeNull()
  expectField('Wind', '-7.0%')
  for (const attribute of ['Fire', 'Ice', 'Physical', 'Ether']) {
    toggle(attribute)
    expectField(attribute, '-7.0%')
  }
  expect(
    view.queryByRole('button', { name: /Sweeping Cyclone.*Lumiflux/ })
  ).toBeNull()
})
