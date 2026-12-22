import { describe, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Soldier0Anby_gen.json'
import english from '../../../localization/assets/locales/en/char_Soldier0Anby.json'
import { section } from './cissiaTestFixture'
import {
  setupSoldier0AnbySheet,
  soldier0AnbySheet,
} from './soldier0AnbyTestFixture'

setupSoldier0AnbySheet()

/** The Silver Star toggles and value rows under one Mindscape's heading */
function mindscapeSection(mindscape: 2 | 4, markedWithSilverStar: 0 | 1) {
  const view = soldier0AnbySheet({ mindscape: 4 }, { markedWithSilverStar })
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

// Values: ZZZ 3.4, HakushinData c89ce79, character/1381.json, Mindscapes 2 and 4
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
