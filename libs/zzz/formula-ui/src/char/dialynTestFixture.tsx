import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Dialyn_gen.json'
import english from '../../../localization/assets/locales/en/char_Dialyn.json'
import { calc, type Setup } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

export const key = 'Dialyn'

export function setupDialynSheet(teammates: CharacterKey[]) {
  setupVelinaSheet([key, ...teammates])
  beforeAll(() => {
    i18n.addResourceBundle('en', 'char_Dialyn_gen', generated)
    i18n.addResourceBundle('en', 'char_Dialyn', english)
  })
}

export const dialynSheet = (setup: Setup) =>
  render(
    <VelinaSheet main={key} calc={calc(key, setup)}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
