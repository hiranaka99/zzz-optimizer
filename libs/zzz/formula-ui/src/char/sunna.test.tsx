import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import english from '../../../localization/assets/locales/en/char_Sunna.json'
import {
  renderSheet,
  rows,
  Sheet,
  section,
  setupSheets,
  TeammateCard,
} from './sheetTestUtils'

const key = 'Sunna'

setupSheets(key, 'Soldier11')

// HakushinData c89ce79, character/1491.json:1089,1206-1207
describe('Sunna — Ultimate heal', () => {
  it.each([
    [1, 0, '200'],
    [12, 0, '2950'],
    [12, 5, '3950'],
  ])(
    'at skill Lv. %i and Mindscape %i, heals %s HP',
    (skillLevel, mindscape, hp) => {
      const view = renderSheet(key, { skillLevel, mindscape })
      const title = view.getByText(english.ultimate_heal)
      expect(section(view, title)).toBe('Ultimate: Smash It All!')
      expect(title.closest('li')?.textContent).toBe(
        `${english.ultimate_heal}${hp}`
      )
    }
  )
})

// HakushinData c89ce79, character/1491.json:1703
it.each([
  [5, []],
  [6, [50]],
])(
  'at Mindscape %i, a teammate’s page lists %j as the squad’s Cat’s Gaze DMG Bonus, without Sunna’s own CRIT DMG',
  (mindscape, squadBonus) => {
    const main: CharacterKey = 'Soldier11'
    const setup = { mindscape, conds: { focusedCreation: 1 }, squad: [main] }
    const view = render(
      <Sheet agent={key} setup={setup} main={main}>
        <TeammateCard teammate={key} main={main} mindscape={mindscape} />
      </Sheet>
    )
    const shown = rows(view, english.m6_catsGazeDmg_)
    expect(shown.map(({ value }) => value)).toEqual(squadBonus)
    expect(rows(view, english.m6_crit_dmg_)).toEqual([])
  }
)
