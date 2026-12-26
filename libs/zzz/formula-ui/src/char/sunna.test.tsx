import { describe, expect, it } from 'vitest'
import english from '../../../localization/assets/locales/en/char_Sunna.json'
import { renderSheet, section, setupSheets } from './sheetTestUtils'

const key = 'Sunna'

setupSheets(key)

// HakushinData c89ce79, character/1491.json:1089,1206-1207
describe('Sunna — Ultimate heal', () => {
  it.each([
    [1, 0, '200'],
    [12, 0, '2950'],
    [12, 5, '3950'],
  ])(
    'at skill Lv. %i and Mindscape %i, heals %s HP',
    (skillLevel, mindscape, hp) => {
      const view = renderSheet(key, { skillLevel, mindscape })
      const title = view.getByText(english.ultimate_heal)
      expect(section(view, title)).toBe('Ultimate: Smash It All!')
      expect(title.closest('li')?.textContent).toBe(
        `${english.ultimate_heal}${hp}`
      )
    }
  )
})
