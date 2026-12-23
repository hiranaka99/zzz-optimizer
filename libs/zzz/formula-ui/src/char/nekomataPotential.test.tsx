import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Nekomata_gen.json'
import english from '../../../localization/assets/locales/en/char_Nekomata.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows, section as sectionOf } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Nekomata'
const section = 'Awakened Potential: Nightborne Instinct'
const label = 'In the Pawpad Ambush state'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Nekomata_gen', generated)
  i18n.addResourceBundle('en', 'char_Nekomata', english)
})
afterEach(() => {
  vi.unstubAllEnvs()
})

/** Nekomata's sheet, with or without the Pawpad Ambush state */
const nekomataSheet = (potential: number, pawpad_ambush = 1) =>
  render(
    <VelinaSheet
      main={key}
      calc={calc(key, { potential, conds: { pawpad_ambush } })}
    >
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )

type View = ReturnType<typeof nekomataSheet>

/** The CRIT DMG of each row in the Nightborne Instinct section */
const potentialCritDmg = (view: View) =>
  rows(view, 'CRIT DMG')
    .filter((row) => row.section === section)
    .map(({ value }) => value)

const toggleSections = (view: View) =>
  view
    .queryAllByRole('button', { name: label })
    .map((toggle) => sectionOf(view, toggle))

// HakushinData c89ce79, character/1021.json:1723-1782
it.each([
  { potential: 2, crit_dmg_: 20 },
  { potential: 3, crit_dmg_: 30 },
  { potential: 4, crit_dmg_: 40 },
  { potential: 5, crit_dmg_: 50 },
  { potential: 6, crit_dmg_: 60 },
])(
  'shows the Pawpad Ambush toggle with $crit_dmg_% CRIT DMG at Potential Lv. $potential',
  ({ potential, crit_dmg_ }) => {
    const view = nekomataSheet(potential)
    expect(view.getByRole('heading', { name: 'Potential' })).toBeTruthy()
    expect(toggleSections(view)).toEqual([section])
    expect(potentialCritDmg(view)).toEqual([crit_dmg_])
  }
)

it('keeps the toggle but no CRIT DMG outside Pawpad Ambush', () => {
  const view = nekomataSheet(6, 0)
  expect(toggleSections(view)).toEqual([section])
  expect(potentialCritDmg(view)).toEqual([])
})

it.each([0, 1])('hides the whole section at Potential Lv. %i', (potential) => {
  // Zero rows show in development, so they can't pass for a hidden section
  vi.stubEnv('NODE_ENV', 'development')
  const view = nekomataSheet(potential)
  expect(view.queryByRole('heading', { name: 'Potential' })).toBeNull()
  expect(view.queryByText(section)).toBeNull()
  expect(toggleSections(view)).toEqual([])
  expect(potentialCritDmg(view)).toEqual([])
})
