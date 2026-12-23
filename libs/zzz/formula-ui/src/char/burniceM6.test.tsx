import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Burnice_gen.json'
import english from '../../../localization/assets/locales/en/char_Burnice.json'
import { TagTitle } from '../components/TagTitle'
import { calc, hitTag, text } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key: CharacterKey = 'Burnice'
const extraBurn = 'Additional Burn DMG (once every 20s)'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Burnice_gen', generated)
  i18n.addResourceBundle('en', 'char_Burnice', english)
})

// HakushinData c89ce79, character/1171.json:1895
it('shows the Mindscape 6 Burn as a hit, with no setting to turn it on', () => {
  const view = render(
    <VelinaSheet main={key} calc={calc(key, { mindscape: 6 })}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
  const m6 = generated.mindscapes[6].name
  const row = view.getByText(extraBurn).closest('li')!
  expect(section(view, row)).toBe(m6)
  expect(row.textContent).toMatch(/[1-9][\d,.]*$/)
  // Double Shot still turns the Fire RES ignore on
  const settings = view
    .getAllByRole('button')
    .filter((button) => section(view, button) === m6)
    .map((button) => button.textContent!.trim())
    .filter(Boolean) // Icon buttons
  expect(settings).toEqual([english.m6Cond])
})

it('names the extra Burn in target lists', () => {
  expect(text(<TagTitle tag={hitTag(key, 'm6_burn_dmg')} />)).toBe(extraBurn)
})
