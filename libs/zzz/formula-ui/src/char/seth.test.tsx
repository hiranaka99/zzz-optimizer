import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Seth_gen.json'
import english from '../../../localization/assets/locales/en/char_Seth.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Seth'
const m6 = 'Idealist'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Seth_gen', generated)
  i18n.addResourceBundle('en', 'char_Seth', english)
})

/** The rows in the Mindscape 6 section of Seth's sheet */
function m6Rows(mindscape: number) {
  const view = render(
    <VelinaSheet main={key} calc={calc(key, { mindscape })}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
  return [...view.container.querySelectorAll('li')]
    .filter((row) => section(view, row) === m6)
    .map((row) => row.textContent)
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
