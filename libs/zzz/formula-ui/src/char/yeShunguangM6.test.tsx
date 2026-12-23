import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_YeShunguang_gen.json'
import english from '../../../localization/assets/locales/en/char_YeShunguang.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows, section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'YeShunguang'
const m6 = 'Lantern Wish'
const bonus =
  'Last hit of Return to Dust and Cleaving Heavens • Extra Physical DMG from ATK'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_YeShunguang_gen', generated)
  i18n.addResourceBundle('en', 'char_YeShunguang', english)
})

const yeShunguangSheet = (mindscape: number) =>
  render(
    <VelinaSheet main={key} calc={calc(key, { mindscape })}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )

// ZZZ 3.4 text: https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1431.json#L2706
it('shows the additional DMG of the last hits as the only value of Mindscape 6', () => {
  const view = yeShunguangSheet(6)
  expect(rows(view, bonus)).toEqual([{ section: m6, value: 1500 }])
  const m6Rows = [...view.container.querySelectorAll('li')].filter(
    (row) => section(view, row) === m6
  )
  expect(m6Rows).toHaveLength(1)
})

it('hides the additional DMG below Mindscape 6', () => {
  expect(rows(yeShunguangSheet(5), bonus)).toEqual([])
})
