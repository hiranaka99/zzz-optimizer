import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { fireEvent, render, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Sheet, setupSheets } from './sheetTestUtils'

setupSheets('Velina', 'Roxy', 'Anby')

function sheet(
  mindscape: number,
  mate: 'Roxy' | 'Anby',
  update?: SetConditionalFunc
) {
  return (
    <Sheet
      agent="Velina"
      setup={{ mindscape, squad: [mate] }}
      update={update}
    />
  )
}

it('offers shared Windswept at M0 and keeps locked Mindscapes readable', () => {
  const setConditional = vi.fn<SetConditionalFunc>()
  const view = render(sheet(0, 'Roxy', setConditional))
  fireEvent.click(view.getByText('Orderly Elegance'))
  expect(view.container.textContent).toContain('When squad members deal')
  fireEvent.click(view.getByText('Saturation Project'))
  expect(view.container.textContent).toContain('are further increased by 15%')
  expect(view.queryByText('Squad Wind Anomaly DMG RES Ignore')).toBeNull()
  fireEvent.click(view.getByRole('button', { name: 'Enemy is Windswept' }))
  expect(setConditional).toHaveBeenLastCalledWith(
    'anomaly',
    'windswept',
    'Velina',
    null,
    1
  )
})

it('updates the active bonuses when swapping teammates and Mindscapes', () => {
  const m0 = sheet(0, 'Roxy')
  const view = render(m0)
  function expectField(label: string, value: string) {
    const row = view.getByText(label).closest('li')!
    expect(within(row).queryByText(value), label).toBeTruthy()
  }
  const bonus = 'Velina’s Windswept DMG Bonus'
  const ignore = 'Squad Wind Anomaly DMG RES Ignore'
  expectField(bonus, '10%')
  view.rerender(sheet(1, 'Roxy'))
  expectField(bonus, '10%')
  expectField(ignore, '20%')

  view.rerender(sheet(2, 'Roxy'))
  expectField(bonus, '25%')
  view.rerender(sheet(2, 'Anby'))
  expectField(bonus, '0%')
  expectField(ignore, '20%')
  view.rerender(m0)
  expectField(bonus, '10%')
  expect(view.queryByText(ignore)).toBeNull()
})
