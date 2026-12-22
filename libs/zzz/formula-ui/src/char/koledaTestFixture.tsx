import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Koleda_gen.json'
import english from '../../../localization/assets/locales/en/char_Koleda.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

export const key: CharacterKey = 'Koleda'

export function setupKoledaSheet() {
  setupVelinaSheet([key])
  beforeAll(() => {
    i18n.addResourceBundle('en', 'char_Koleda_gen', generated)
    i18n.addResourceBundle('en', 'char_Koleda', english)
  })
}

/** Renders Koleda's sheet at level 60 and Core F */
export function koledaSheet({
  potential = 0,
  mindscape = 0,
  quick_use = 0,
  update = vi.fn(),
}) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core: 6,
        mindscape,
        potential,
      })
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    conditionalEntries(key, key, null)('quick_use', quick_use),
  ])
  return render(
    <VelinaSheet main={key} calc={calc} update={update}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}
