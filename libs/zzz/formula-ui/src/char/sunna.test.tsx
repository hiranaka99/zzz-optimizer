import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Sunna_gen.json'
import english from '../../../localization/assets/locales/en/char_Sunna.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Sunna'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Sunna_gen', generated)
  i18n.addResourceBundle('en', 'char_Sunna', english)
})

// HakushinData c89ce79, character/1491.json:1089,1206-1207
describe('Sunna — Ultimate heal', () => {
  it.each([
    [1, 0, '200'],
    [12, 0, '2950'],
    [12, 5, '3950'],
  ])(
    'at skill Lv. %i and Mindscape %i, heals %s HP',
    (skillLevel, mindscape, hp) => {
      const view = render(
        <VelinaSheet main={key} calc={calc(key, { skillLevel, mindscape })}>
          <CharMechanicsGroupedDisplay charKey={key} />
        </VelinaSheet>
      )
      const title = view.getByText(english.ultimate_heal)
      expect(section(view, title)).toBe('Ultimate: Smash It All!')
      expect(title.closest('li')?.textContent).toBe(
        `${english.ultimate_heal}${hp}`
      )
    }
  )
})
