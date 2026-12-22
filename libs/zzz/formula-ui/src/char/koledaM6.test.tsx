import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  enemy,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Koleda_gen.json'
import english from '../../../localization/assets/locales/en/char_Koleda.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows, section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key: CharacterKey = 'Koleda'
setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Koleda_gen', generated)
  i18n.addResourceBundle('en', 'char_Koleda', english)
})

const m6 = 'Saturated Blast'
const bonus =
  'EX Special, Chain Attack and Ultimate explosions • Extra Fire DMG from ATK'

/** Koleda's sheet at level 60 and Core F */
function koledaSheet(mindscape: number) {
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
      })
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
  ])
  return render(
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}

// ZZZ 3.4 text, HakushinData c89ce79, character/1101.json:1955
it('shows the Mindscape 6 explosion bonus as the only value in its section', () => {
  const view = koledaSheet(6)
  expect(rows(view, bonus)).toEqual([{ section: m6, value: 360 }])
  const m6Rows = [...view.container.querySelectorAll('li')].filter(
    (row) => section(view, row) === m6
  )
  expect(m6Rows).toHaveLength(1)
})

it('hides the explosion bonus below Mindscape 6', () => {
  expect(rows(koledaSheet(5), bonus)).toEqual([])
})
