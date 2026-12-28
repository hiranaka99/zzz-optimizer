import { expect, it } from 'vitest'
import { renderSheet, sectionRows, setupSheets } from './sheetTestUtils'

const key = 'Seth'
const m6 = 'Idealist'

setupSheets(key)

// ZZZ 3.4 text: https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1271.json#L1615
it('shows only the Finishing Move bonuses in the Mindscape 6 section', () => {
  const view = renderSheet(key, { mindscape: 6 })
  expect(sectionRows(view, m6)).toEqual([
    expect.stringMatching(
      /Finishing Move • Extra Electric DMG from ATK\D*500(\.0+)?%$/
    ),
    expect.stringMatching(/Finishing Move CRIT Rate\D*100(\.0+)?%$/),
    expect.stringMatching(/Finishing Move CRIT DMG\D*60(\.0+)?%$/),
  ])
})
