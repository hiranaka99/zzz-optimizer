import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_ZhuYuan_gen.json'
import english from '../../../localization/assets/locales/en/char_ZhuYuan.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'ZhuYuan'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_ZhuYuan_gen', generated)
  i18n.addResourceBundle('en', 'char_ZhuYuan', english)
})

// "shoot an additional 4-bullet Ether Buckshot. Each extra bullet deals DMG
// equal to 220% of Zhu Yuan's ATK."
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1241.json#L1812
it('labels the Mindscape 6 DMG as one of four bullets', () => {
  const view = render(
    <VelinaSheet main={key} calc={calc(key, { mindscape: 6 })}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
  const m6Rows = [...view.container.querySelectorAll('li')].filter(
    (row) => section(view, row) === generated.mindscapes['6'].name
  )
  expect(m6Rows).toHaveLength(1)
  expect(m6Rows[0].textContent).toMatch(
    /^Ether Buckshot DMG \(1 of 4 Bullets\)[\d,.]+$/
  )
})
