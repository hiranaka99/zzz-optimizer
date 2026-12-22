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
import { beforeAll } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Harumasa_gen.json'
import english from '../../../localization/assets/locales/en/char_Harumasa.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key: CharacterKey = 'Harumasa'

export function setupHarumasaSheet() {
  setupVelinaSheet([key])
  beforeAll(() => {
    i18n.addResourceBundle('en', 'char_Harumasa_gen', generated)
    i18n.addResourceBundle('en', 'char_Harumasa', english)
  })
}

/** Renders Harumasa's sheet at level 60 and Core F */
export function harumasaSheet(
  potential: number,
  conds: Record<string, number> = {}
) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core: 6,
        potential,
      })
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    ...Object.entries(conds).map(([name, value]) =>
      conditionalEntries(key, key, null)(name, value)
    ),
  ])
  return render(
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}
