import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Ellen_gen.json'
import english from '../../../localization/assets/locales/en/char_Ellen.json'
import { calc, type Setup } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows, section as sectionOf } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Ellen'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Ellen_gen', generated)
  i18n.addResourceBundle('en', 'char_Ellen', english)
})

/** Ellen's sheet at level 60 and Core F */
const ellenSheet = (setup: Setup) =>
  render(
    <VelinaSheet main={key} calc={calc(key, setup)}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )

const core = 'Core Passive: Sharp-Toothed'

// HakushinData c89ce79, character/1191.json:2210 and 2308
it.each([
  { potential: 0, enhanced: [] },
  { potential: 1, enhanced: [{ section: core, value: 100 }] },
])(
  'shows the Core Passive CRIT DMG that Potential Lv. $potential has',
  ({ potential, enhanced }) => {
    const view = ellenSheet({ potential })
    for (const hits of [
      'Basic Attack: Flash Freeze Trimming and, from Potential Lv. 1, Glacial Blade Wave and Icy Blade',
      'Dash Attack: Arctic Ambush (Charged Scissors)',
    ])
      expect(rows(view, `${hits} CRIT DMG`), hits).toEqual([
        { section: core, value: 100 },
      ])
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
    const inSection = [...view.container.querySelectorAll('li')].filter(
      (row) => sectionOf(view, row) === section
    )
    expect(inSection).toHaveLength(1)
  }
)
