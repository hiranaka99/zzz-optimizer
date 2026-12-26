import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { ownBuff } from '@genshin-optimizer/zzz/formula'
import { render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import {
  renderSheet,
  Sheet,
  section as sectionOf,
  sectionRows,
  setupSheets,
  TeammateCard,
} from './sheetTestUtils'

const key: CharacterKey = 'Rina'
const mate: CharacterKey = 'Grace'
const section = 'Awakened Potential: Perfect Service'
const label = 'When ordering Drusilla or Anastella to attack'

setupSheets(key, mate)
afterEach(() => {
  vi.unstubAllEnvs()
})

/** Rina at Core F with 38.4% initial PEN Ratio, and Grace, both level 60 */
const setup = (potential: number, minions_onField = 1) => ({
  potential,
  conds: { minions_onField },
  member: [ownBuff.initial.pen_.add(0.24)],
  squad: [mate],
})
const rinaSheet = (potential: number, minions_onField?: number) =>
  renderSheet(key, setup(potential, minions_onField))

// HakushinData c89ce79, character/1211.json:1667-1712. With the 1.6%, Rina has
// 40% in-combat PEN Ratio
it.each([
  { potential: 2, atk: 120, def: 100 },
  { potential: 3, atk: 168, def: 140 },
  { potential: 4, atk: 220, def: 180 },
  { potential: 5, atk: 268, def: 220 },
  { potential: 6, atk: 320, def: 260 },
])(
  'shows the PEN Ratio, ATK and DEF of Perfect Service at Potential Lv. $potential',
  ({ potential, atk, def }) => {
    expect(sectionRows(rinaSheet(potential), section)).toEqual([
      'PEN Ratio1.6%',
      `Combat ATK${atk}`,
      `Combat DEF${def}`,
    ])
  }
)

it('keeps only the PEN Ratio while the minions are not ordered', () => {
  const view = rinaSheet(6, 0)
  expect(sectionRows(view, section)).toEqual(['PEN Ratio1.6%'])
  // One toggle for the Core Passive, one for Perfect Service
  const toggles = view.getAllByRole('button', { name: label })
  expect(toggles.map((toggle) => sectionOf(view, toggle))).toContain(section)
})

it.each([0, 1])('hides the whole section at Potential Lv. %i', (potential) => {
  // Zero rows show in development, so they can't pass for a hidden section
  vi.stubEnv('NODE_ENV', 'development')
  const view = rinaSheet(potential)
  expect(view.queryByRole('heading', { name: 'Potential' })).toBeNull()
  expect(view.queryByText(section)).toBeNull()
  expect(sectionRows(view, section)).toEqual([])
})

it('shows a teammate the ATK and DEF, but not her own PEN Ratio', () => {
  const view = render(
    <Sheet agent={key} setup={setup(6)} main={mate}>
      <TeammateCard teammate={key} main={mate} />
    </Sheet>
  )
  const rows = [...view.container.querySelectorAll('li')].map((row) =>
    row.textContent!.trim()
  )
  expect(rows).toContain('Combat ATK320')
  expect(rows).toContain('Combat DEF260')
  expect(rows).not.toContain('PEN Ratio1.6%')
})
