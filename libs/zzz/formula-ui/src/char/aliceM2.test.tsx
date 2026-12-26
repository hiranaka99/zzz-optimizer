import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Alice_gen.json'
import { renderSheet, setupSheets } from './sheetTestUtils'

const key: CharacterKey = 'Alice'

setupSheets(key)

/** The value rows of Alice's Mindscape 2 section, as label and value */
function m2Rows(mindscape: number) {
  const view = renderSheet(key, { mindscape })
  const section = view
    .getByRole('heading', { name: generated.mindscapes[2].name })
    .closest('.MuiCard-root')!
  const rows = [...section.querySelectorAll('li')].map((row) =>
    row.textContent!.trim()
  )
  view.unmount()
  return rows
}

// "All squad members' Assault DMG increases by 15%. Disorder DMG against
// enemies suffering from Physical Anomaly increases by 15%."
// 3.4 char_Alice_gen.json, mindscapes.2.desc
it.each([2, 6])(
  'at M%i lists the Assault and Disorder buffs once each',
  (m) => {
    expect(m2Rows(m)).toEqual([
      'Physical Anomaly Buff Bonus15%',
      'Physical Disorder Buff Bonus15%',
    ])
  }
)

it('lists neither buff below M2', () => {
  expect(m2Rows(1)).toEqual([])
})
