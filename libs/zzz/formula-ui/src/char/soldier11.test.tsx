import { expect, it } from 'vitest'
import type { Setup } from '../formulaTestUtils'
import { renderSheet, rows, sectionRows, setupSheets } from './sheetTestUtils'

const key = 'Soldier11'

setupSheets(key)

/** Soldier 11's sheet at level 60 and Core F */
const soldier11Sheet = (setup: Setup) => renderSheet(key, setup)

// HakushinData c89ce79, character/1041.json:275-277 and 1960-2036: Potential
// Lv. 1 adds Fire Assault, and Lv. 2 the first Awakened Potential
it.each([
  { potential: 0, fireAssault: 0, awakened: 0 },
  { potential: 1, fireAssault: 1, awakened: 0 },
  { potential: 2, fireAssault: 1, awakened: 1 },
])(
  'shows only what Potential Lv. $potential has',
  ({ potential, fireAssault, awakened }) => {
    const view = soldier11Sheet({ potential })
    const headings = (name: string) =>
      view.queryAllByRole('heading', { name }).length
    expect(headings('Basic Attack: Fire Suppression')).toBe(1)
    expect(headings('Basic Attack: Fire Assault')).toBe(fireAssault)
    expect(headings('Potential')).toBe(awakened)
  }
)

// HakushinData c89ce79, character/1041.json:1890-1891
it('shows one Mindscape 2 row for all three attack types', () => {
  const view = soldier11Sheet({ mindscape: 2, conds: { m2_stacks: 12 } })
  const label = 'Basic Attack, Dash Attack, and Dodge Counter DMG'
  const section = 'Scorching Convergence'
  expect(rows(view, label)).toEqual([{ section, value: 36 }])
  const inSection = sectionRows(view, section)
  expect(inSection).toHaveLength(1)
})
