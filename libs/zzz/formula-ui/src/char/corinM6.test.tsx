import { fireEvent } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import {
  renderSheet,
  rows,
  section,
  sectionRows,
  setupSheets,
} from './sheetTestUtils'

const key = 'Corin'
const m6 = 'Accumulated Release'
const chargeControl = "When Corin's extended slash hits an enemy"
const bonus =
  'Dodge Counter, Special, EX Special, Quick Assist and Assist Follow-Up detonations • Extra Physical DMG from ATK'

setupSheets(key)

function corinSheet(mindscape: number, charge: number, update = vi.fn()) {
  return renderSheet(key, { mindscape, conds: { charge } }, update)
}

// ZZZ 3.4 text: https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1061.json#L1738
it.each([
  [40, 120],
  [3, 9],
])(
  'shows the DMG of %i Charge as the only value of Mindscape 6',
  (charge, value) => {
    const view = corinSheet(6, charge)
    expect(rows(view, bonus)).toEqual([{ section: m6, value }])
    expect(sectionRows(view, m6)).toHaveLength(1)
  }
)

it('sets 0 to 40 Charge in the Mindscape 6 section', () => {
  const update = vi.fn()
  const view = corinSheet(6, 0, update)
  const slider = view.getByRole('slider', { name: chargeControl })
  expect(section(view, slider)).toBe(m6)
  expect(slider.getAttribute('min')).toBe('0')
  expect(slider.getAttribute('max')).toBe('40')
  fireEvent.change(slider, { target: { value: 40 } })
  expect(update).toHaveBeenCalledWith(key, 'charge', key, null, 40)
})

it('hides the Charge control and DMG below Mindscape 6 even with saved Charge', () => {
  const view = corinSheet(5, 40)
  expect(view.queryByRole('slider', { name: chargeControl })).toBeNull()
  expect(rows(view, bonus)).toEqual([])
})
