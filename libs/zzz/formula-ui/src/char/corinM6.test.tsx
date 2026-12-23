import { i18n } from '@genshin-optimizer/zzz/i18n'
import { fireEvent, render } from '@testing-library/react'
import { beforeAll, expect, it, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Corin_gen.json'
import english from '../../../localization/assets/locales/en/char_Corin.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows, section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Corin'
const m6 = 'Accumulated Release'
const chargeControl = "When Corin's extended slash hits an enemy"
const bonus =
  'Dodge Counter, Special, EX Special, Quick Assist and Assist Follow-Up detonations • Extra Physical DMG from ATK'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Corin_gen', generated)
  i18n.addResourceBundle('en', 'char_Corin', english)
})

function corinSheet(mindscape: number, charge: number, update = vi.fn()) {
  return render(
    <VelinaSheet
      main={key}
      calc={calc(key, { mindscape, conds: { charge } })}
      values={[
        {
          sheet: key,
          src: key,
          dst: null,
          condKey: 'charge',
          condValue: charge,
        },
      ]}
      update={update}
    >
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}

// ZZZ 3.4 text: https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1061.json#L1738
it.each([
  [40, 120],
  [3, 9],
])(
  'shows the DMG of %i Charge as the only value of Mindscape 6',
  (charge, value) => {
    const view = corinSheet(6, charge)
    expect(rows(view, bonus)).toEqual([{ section: m6, value }])
    const m6Rows = [...view.container.querySelectorAll('li')].filter(
      (row) => section(view, row) === m6
    )
    expect(m6Rows).toHaveLength(1)
  }
)

it('sets 0 to 40 Charge in the Mindscape 6 section', () => {
  const update = vi.fn()
  const view = corinSheet(6, 0, update)
  const slider = view.getByRole('slider', { name: chargeControl })
  expect(section(view, slider)).toBe(m6)
  expect(slider.getAttribute('min')).toBe('0')
  expect(slider.getAttribute('max')).toBe('40')
  fireEvent.change(slider, { target: { value: 40 } })
  expect(update).toHaveBeenCalledWith(key, 'charge', key, null, 40)
})

it('hides the Charge DMG below Mindscape 6', () => {
  expect(rows(corinSheet(5, 40), bonus)).toEqual([])
})
