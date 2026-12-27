import { conditionalEntries } from '@genshin-optimizer/zzz/formula'
import { afterEach, expect, it, vi } from 'vitest'
import {
  renderSheet,
  rows,
  section as sectionOf,
  setupSheets,
} from './sheetTestUtils'

const key = 'Nekomata'
const section = 'Awakened Potential: Nightborne Instinct'
const label = 'In the Pawpad Ambush state'

setupSheets(key)
afterEach(() => {
  vi.unstubAllEnvs()
})

/** Nekomata's sheet, with or without Pawpad Ambush and a Stunned enemy */
const nekomataSheet = (
  potential: number,
  pawpad_ambush = 1,
  mindscape = 0,
  stunned = 0
) =>
  renderSheet(key, {
    potential,
    mindscape,
    conds: { pawpad_ambush },
    team: [conditionalEntries('enemy', key, null)('isStunned', stunned)],
  })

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
it('shows the Pawpad Ambush toggle and CRIT DMG at Potential Lv. 2', () => {
  const view = nekomataSheet(2)
  expect(view.getByRole('heading', { name: 'Potential' })).toBeTruthy()
  expect(toggleSections(view)).toEqual([section])
  expect(potentialCritDmg(view)).toEqual([20])
})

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

// In Pawpad Ambush, every attack counts as hitting from behind (HakushinData
// c89ce79, character/1021.json), which Mindscape 1 needs
it.each([
  { pawpad_ambush: 0, shown: [] },
  { pawpad_ambush: 1, shown: [16] },
])(
  'shows $shown% RES ignore at Mindscape 1 with Pawpad Ambush set to $pawpad_ambush',
  ({ pawpad_ambush, shown }) => {
    const view = nekomataSheet(6, pawpad_ambush, 1)
    expect(
      rows(view, 'Physical Direct DMG RES Ignore').map(({ value }) => value)
    ).toEqual(shown)
  }
)

// "If the enemy is Stunned, all Nekomata's attacks against them are considered
// back attacks" (HakushinData c89ce79, character/1021.json:1647)
it.each([
  { stunned: 0, shown: [] },
  { stunned: 1, shown: [16] },
])(
  'shows $shown% RES ignore at Mindscape 1 with the enemy’s Stunned setting at $stunned',
  ({ stunned, shown }) => {
    const view = nekomataSheet(0, 0, 1, stunned)
    expect(
      rows(view, 'Physical Direct DMG RES Ignore').map(({ value }) => value)
    ).toEqual(shown)
  }
)
