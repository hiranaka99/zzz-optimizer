import { expect, it } from 'vitest'
import { renderSheet, sectionRows, setupSheets } from './sheetTestUtils'

const key = 'Seth'
const m6 = 'Idealist'

setupSheets(key)

/** The rows in the Mindscape 6 section of Seth's sheet */
function m6Rows(mindscape: number) {
  const view = renderSheet(key, { mindscape })
  return sectionRows(view, m6)
}

// ZZZ 3.4 text: https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1271.json#L1615
it('shows only the Finishing Move bonuses in the Mindscape 6 section', () => {
  expect(m6Rows(6)).toEqual([
    expect.stringMatching(
      /Finishing Move • Extra Electric DMG from ATK\D*500(\.0+)?%$/
    ),
    expect.stringMatching(/Finishing Move CRIT Rate\D*100(\.0+)?%$/),
    expect.stringMatching(/Finishing Move CRIT DMG\D*60(\.0+)?%$/),
  ])
})

it('hides the Finishing Move bonuses below Mindscape 6', () => {
  expect(m6Rows(5)).toEqual([])
})
