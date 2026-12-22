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
import generated from '../../../dm-localization/assets/locales/en/char_Alice_gen.json'
import english from '../../../localization/assets/locales/en/char_Alice.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key: CharacterKey = 'Alice'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Alice_gen', generated)
  i18n.addResourceBundle('en', 'char_Alice', english)
})

/** The value rows of Alice's Mindscape 2 section, as label and value */
function m2Rows(mindscape: number) {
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
  const view = render(
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
  const section = view
    .getByRole('heading', { name: generated.mindscapes[2].name })
    .closest('.MuiCard-root')!
  const rows = [...section.querySelectorAll('li')].map((row) =>
    row.textContent!.trim()
  )
  view.unmount()
  return rows
}

// "All squad members' Assault DMG increases by 15%. Disorder DMG against
// enemies suffering from Physical Anomaly increases by 15%."
// 3.4 char_Alice_gen.json, mindscapes.2.desc
it.each([2, 6])(
  'at M%i lists the Assault and Disorder buffs once each',
  (m) => {
    expect(m2Rows(m)).toEqual([
      'Physical Anomaly Buff Bonus15%',
      'Physical Disorder Buff Bonus15%',
    ])
  }
)

it('lists neither buff below M2', () => {
  expect(m2Rows(1)).toEqual([])
})
