import { expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_ZhuYuan_gen.json'
import { renderSheet, sectionRows, setupSheets } from './sheetTestUtils'

const key = 'ZhuYuan'

setupSheets(key)

// "shoot an additional 4-bullet Ether Buckshot. Each extra bullet deals DMG
// equal to 220% of Zhu Yuan's ATK."
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1241.json#L1812
it('labels the Mindscape 6 DMG as one of four bullets', () => {
  const view = renderSheet(key, { mindscape: 6 })
  const m6Rows = sectionRows(view, generated.mindscapes['6'].name)
  expect(m6Rows).toHaveLength(1)
  expect(m6Rows[0]).toMatch(/^Ether Buckshot DMG \(1 of 4 Bullets\)[\d,.]+$/)
})
