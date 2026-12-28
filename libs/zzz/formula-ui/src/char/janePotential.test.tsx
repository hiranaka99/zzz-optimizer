import { expect, it } from 'vitest'
import { renderSheet, section, setupSheets } from './sheetTestUtils'

setupSheets('Jane')

// ZZZ 3.4, HakushinData c89ce79, character/1261.json:2121-2170
it('shows only Assault CRIT DMG in Jane’s Potential card at Lv. 2', () => {
  const view = renderSheet('Jane', { potential: 2 })
  const card = view
    .getByRole('heading', { name: 'Potential' })
    .closest('.MuiCard-root')!
  const rows = [...card.querySelectorAll('li')].map((row) => ({
    section: section(view, row),
    text: row.textContent!.trim(),
  }))
  expect(rows).toEqual([
    {
      section: 'Awakened Potential: Lethal Dance',
      text: "Jane's Assault CRIT DMG10%",
    },
  ])
})
