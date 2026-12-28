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
  expect(sectionRows(view, m6)).toHaveLength(1)
})
