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
import { beforeAll, describe, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Soldier0Anby_gen.json'
import english from '../../../localization/assets/locales/en/char_Soldier0Anby.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key: CharacterKey = 'Soldier0Anby'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Soldier0Anby_gen', generated)
  i18n.addResourceBundle('en', 'char_Soldier0Anby', english)
})

/** The Silver Star toggles and value rows under one Mindscape's heading */
function mindscapeSection(mindscape: 2 | 4, markedWithSilverStar: 0 | 1) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core: 6,
        mindscape: 4,
      })
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    conditionalEntries(
      key,
      key,
      null
    )('markedWithSilverStar', markedWithSilverStar),
  ])
  const view = render(
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
  const inSection = (el: Element) =>
    section(view, el) === generated.mindscapes[mindscape].name
  const toggles = view
    .getAllByRole('button', { name: english.coreCond })
    .filter(inSection)
  const result = {
    toggles: toggles.length,
    rows: [...view.container.querySelectorAll('li')]
      .filter(inSection)
      .map((row) => ({
        text: row.textContent!.trim(),
        // A toggle shares its card with the values it controls
        underToggle: toggles.some((toggle) =>
          toggle.parentElement!.contains(row)
        ),
      })),
  }
  view.unmount()
  return result
}

// Values: HakushinData 3.4, `libs/zzz/stats/Data/Characters/Soldier0Anby.json`
describe('Soldier 0 - Anby’s Mindscapes on her sheet', () => {
  it.each([0, 1] as const)(
    'show M2’s CRIT Rate without a Silver Star toggle, with Silver Star at %i',
    (silverStar) => {
      expect(mindscapeSection(2, silverStar)).toEqual({
        toggles: 0,
        rows: [{ text: 'CRIT Rate12%', underToggle: false }],
      })
    }
  )

  it('show M4’s Electric RES ignore under its Silver Star toggle', () => {
    expect(mindscapeSection(4, 1)).toEqual({
      toggles: 1,
      rows: [{ text: 'Electric Direct DMG RES Ignore12%', underToggle: true }],
    })
    expect(mindscapeSection(4, 0)).toEqual({ toggles: 1, rows: [] })
  })
})
