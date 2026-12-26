import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Burnice_gen.json'
import english from '../../../localization/assets/locales/en/char_Burnice.json'
import { TagTitle } from '../components/TagTitle'
import { hitTag, text } from '../formulaTestUtils'
import { renderSheet, section, setupSheets } from './sheetTestUtils'

const key: CharacterKey = 'Burnice'
const extraBurn = 'Additional Burn DMG (once every 20s)'

setupSheets(key)

// HakushinData c89ce79, character/1171.json:1895
it('shows the Mindscape 6 Burn as a hit, with no setting to turn it on', () => {
  const view = renderSheet(key, { mindscape: 6 })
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
