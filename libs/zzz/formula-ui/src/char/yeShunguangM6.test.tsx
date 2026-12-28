import { expect, it } from 'vitest'
import { renderSheet, rows, sectionRows, setupSheets } from './sheetTestUtils'

const key = 'YeShunguang'
const m6 = 'Lantern Wish'
const bonus =
  'Last hit of Return to Dust and Cleaving Heavens • Extra Physical DMG from ATK'

setupSheets(key)

// ZZZ 3.4 text: https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1431.json#L2706
it('shows the additional DMG of the last hits as the only value of Mindscape 6', () => {
  const view = renderSheet(key, { mindscape: 6 })
  expect(rows(view, bonus)).toEqual([{ section: m6, value: 1500 }])
  expect(sectionRows(view, m6)).toHaveLength(1)
})
