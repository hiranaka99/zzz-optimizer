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
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_NangongYu_gen.json'
import english from '../../../localization/assets/locales/en/char_NangongYu.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'NangongYu'
setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_NangongYu_gen', generated)
  i18n.addResourceBundle('en', 'char_NangongYu', english)
})

function sheet(etherVeil: number) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core: 6,
      })
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    conditionalEntries(key, key, null)('etherVeil', etherVeil),
  ])
  return (
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}

// ZZZ 3.4, HakushinData c89ce79, character/1511.json:1014
it('shows the Delusion Reprise setting, and its squad ATK only while it is on', () => {
  const view = render(sheet(0))
  expect(
    view.getByText(
      'Ether Veil: Delusion Reprise active after Ultimate: Meteor Shower (+50 squad ATK for 30s, shared with Aria and Sunna)'
    )
  ).toBeTruthy()

  const title = 'Squad ATK from Delusion Reprise'
  expect(view.queryByText(title)).toBeNull()
  view.rerender(sheet(1))
  expect(view.getByText(title).closest('li')!.textContent).toMatch(/50(\.0)?$/)
})
