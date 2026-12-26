import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import english from '../../../localization/assets/locales/en/char_JuFufu.json'
import { renderSheet, rows, setupSheets } from './sheetTestUtils'

const key: CharacterKey = 'JuFufu'
setupSheets(key)

// Her sheet keeps inactive bonuses visible at zero on purpose (#139)
it.each([0, 1])(
  "keeps Ju Fufu's inactive Potential bonuses at Potential Lv. %i",
  (potential) => {
    const view = renderSheet(key, { potential })
    for (const title of [
      english.potential_chain_final_dmg_,
      english.potential_ult_final_dmg_,
      english.potential_basic_hu_wei_dazeInc_,
      english.potential_dash_hu_wei_dazeInc_,
    ])
      expect(
        rows(view, title).map(({ value }) => value),
        title
      ).toEqual([0])
  }
)
