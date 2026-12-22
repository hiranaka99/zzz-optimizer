import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  enemy,
  own,
  ownBuff,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Promeia_gen.json'
import english from '../../../localization/assets/locales/en/char_Promeia.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Promeia'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Promeia_gen', generated)
  i18n.addResourceBundle('en', 'char_Promeia', english)
})

// ZZZ 3.4 text, HakushinData c89ce79, character/1541.json#L1623 and #L1733
it('shows the bonuses from initial Anomaly Mastery and from Mindscape 2', () => {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core: 6,
        mindscape: 2,
      }),
      // 148 at Core F, so 12 points over 150
      ownBuff.initial.anomMas.add(14)
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
  ])
  const view = render(
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
  const row = (title: string) =>
    view.getByText(title).closest('li')!.textContent
  expect(row('Anomaly Proficiency from initial Anomaly Mastery')).toMatch(
    /18(\.0)?$/
  )
  expect(row('Squad Abloom DMG from initial Anomaly Mastery')).toMatch(/4\.2%$/)
  expect(row('Mindscape 2 Anomaly Proficiency')).toMatch(/40(\.0)?$/)
})
