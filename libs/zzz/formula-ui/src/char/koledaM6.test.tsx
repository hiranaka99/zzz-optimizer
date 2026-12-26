import { expect, it } from 'vitest'
import { renderSheet, rows, sectionRows, setupSheets } from './sheetTestUtils'

setupSheets('Koleda')

const m6 = 'Saturated Blast'
const bonus =
  'EX Special, Chain Attack and Ultimate explosions • Extra Fire DMG from ATK'

// ZZZ 3.4 text, HakushinData c89ce79, character/1101.json:1955
it('shows the Mindscape 6 explosion bonus as the only value in its section', () => {
  const view = renderSheet('Koleda', { mindscape: 6 })
  expect(rows(view, bonus)).toEqual([{ section: m6, value: 360 }])
  const m6Rows = sectionRows(view, m6)
  expect(m6Rows).toHaveLength(1)
})

it('hides the explosion bonus below Mindscape 6', () => {
  expect(rows(renderSheet('Koleda', { mindscape: 5 }), bonus)).toEqual([])
})
