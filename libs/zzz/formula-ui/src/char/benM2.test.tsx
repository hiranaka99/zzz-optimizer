import { own } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Ben_gen.json'
import english from '../../../localization/assets/locales/en/char_Ben.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Ben'
const m2 = 'Offense Through Defense'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Ben_gen', generated)
  i18n.addResourceBundle('en', 'char_Ben', english)
})

/** The rows in the Mindscape 2 section of Ben's sheet, and his in-combat DEF */
function m2Section(mindscape: number) {
  const ben = calc(key, { mindscape })
  const view = render(
    <VelinaSheet main={key} calc={ben}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
  return {
    def: ben.withTag({ src: key, dst: key }).compute(own.final.def).val,
    rows: [...view.container.querySelectorAll('li')]
      .filter((row) => section(view, row) === m2)
      .map((row) => row.textContent),
  }
}

// ZZZ 3.4 text: https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1121.json#L1533
it.each([2, 6])(
  'shows the Block Counter bonus as the only row of Mindscape 2 at Mindscape %i',
  (mindscape) => {
    const { def, rows } = m2Section(mindscape)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toContain('Block Counter Flat DMG (DEF)')
    const value = Number(rows[0]!.replace(/,/g, '').match(/[\d.]+$/)?.[0])
    expect(Math.abs(value - 3 * def)).toBeLessThan(1)
  }
)

it('hides the Block Counter bonus below Mindscape 2', () => {
  expect(m2Section(1).rows).toEqual([])
})
