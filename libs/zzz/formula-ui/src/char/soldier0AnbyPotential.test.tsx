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
import { beforeAll, describe, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Soldier0Anby_gen.json'
import english from '../../../localization/assets/locales/en/char_Soldier0Anby.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key: CharacterKey = 'Soldier0Anby'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Soldier0Anby_gen', generated)
  i18n.addResourceBundle('en', 'char_Soldier0Anby', english)
})

/** The headings of the sheet's cards and of the sections inside them */
function headings(potential: number) {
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
  ])
  const view = render(
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
  const texts = (selector: string) =>
    [...view.container.querySelectorAll(selector)].map((el) => el.textContent)
  const result = { cards: texts('h3'), sections: texts('h4') }
  view.unmount()
  return result
}

// HakushinData c89ce79, character/1381.json: Boundary needs Potential Lv. 1, and
// the Awakened Potential has no text below Lv. 2.
describe('Soldier 0 - Anby’s sheet', () => {
  it.each([
    [0, false, false],
    [1, true, false],
    [2, true, true],
    [6, true, true],
  ])(
    'at Potential Lv. %i shows Boundary: %s, the Potential section: %s',
    (potential, hasBoundary, awakened) => {
      const { cards, sections } = headings(potential)
      expect(sections).toContain('Special Attack: Azure Flash')
      expect(sections.includes('Special Attack: Azure Flash - Boundary')).toBe(
        hasBoundary
      )
      expect(cards).toContain('Core')
      expect(cards.includes('Potential')).toBe(awakened)
    }
  )
})
