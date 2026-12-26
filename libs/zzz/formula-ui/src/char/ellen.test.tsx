import { expect, it } from 'vitest'
import type { Setup } from '../formulaTestUtils'
import { renderSheet, rows, sectionRows, setupSheets } from './sheetTestUtils'

const key = 'Ellen'

setupSheets(key)

/** Ellen's sheet at level 60 and Core F */
const ellenSheet = (setup: Setup) => renderSheet(key, setup)

const core = 'Core Passive: Sharp-Toothed'

// HakushinData c89ce79, character/1191.json:2210 and 2308
it.each([
  { potential: 0, enhanced: [] },
  { potential: 1, enhanced: [{ section: core, value: 100 }] },
])(
  'shows the Core Passive CRIT DMG that Potential Lv. $potential has',
  ({ potential, enhanced }) => {
    const view = ellenSheet({ potential })
    for (const title of [
      'Basic Attack: Flash Freeze Trimming CRIT DMG (also Glacial Blade Wave and Icy Blade from Potential Lv. 1)',
      'Dash Attack: Arctic Ambush (Charged Scissors) CRIT DMG',
    ])
      expect(rows(view, title), title).toEqual([{ section: core, value: 100 }])
    for (const type of ['Chain', 'Ultimate'])
      expect(rows(view, `${type} CRIT DMG`), type).toEqual(enhanced)
  }
)

// HakushinData c89ce79, character/1191.json:2358
it.each([0, 1])(
  'shows The Feast Begins as one DMG Bonus at Potential Lv. %i',
  (potential) => {
    const section = 'The Feast Begins'
    const view = ellenSheet({
      potential,
      mindscape: 6,
      conds: { feast_begins: 1 },
    })
    expect(
      rows(view, 'Dash Attack: Arctic Ambush (Charged Scissors) DMG Bonus')
    ).toEqual([{ section, value: 250 }])
    const inSection = sectionRows(view, section)
    expect(inSection).toHaveLength(1)
  }
)
