import { expect, it } from 'vitest'
import { renderSheet, setupSheets } from './sheetTestUtils'

setupSheets('Soldier0Anby')

// HakushinData c89ce79, character/1381.json: Boundary needs Potential Lv. 1.
it.each([0, 1, 2, 6])(
  'shows Azure Flash and its unlocked variants at Potential Lv. %i',
  (potential) => {
    const view = renderSheet('Soldier0Anby', { potential })
    expect(
      view.getByRole('heading', { name: 'Special Attack: Azure Flash' })
    ).toBeTruthy()
    expect(
      view.queryAllByRole('heading', {
        name: 'Special Attack: Azure Flash - Boundary',
      })
    ).toHaveLength(potential ? 1 : 0)
    if (potential === 6)
      expect(view.getByRole('heading', { name: 'Potential' })).toBeTruthy()
  }
)
