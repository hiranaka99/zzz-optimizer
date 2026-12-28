import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Alice_gen.json'
import { renderSheet, sectionRows, setupSheets } from './sheetTestUtils'

const key: CharacterKey = 'Alice'

setupSheets(key)

// "All squad members' Assault DMG increases by 15%. Disorder DMG against
// enemies suffering from Physical Anomaly increases by 15%."
// 3.4 char_Alice_gen.json, mindscapes.2.desc
it.each([2, 6])(
  'at M%i lists the Assault and Disorder buffs once each',
  (m) => {
    const view = renderSheet(key, { mindscape: m })
    expect(sectionRows(view, generated.mindscapes[2].name)).toEqual([
      'Physical Anomaly Buff Bonus15%',
      'Physical Disorder Buff Bonus15%',
    ])
  }
)
