import { expect, it } from 'vitest'
import { renderSheet, rows, sectionRows, setupSheets } from './sheetTestUtils'

const key = 'Soldier11'

setupSheets(key)

// HakushinData c89ce79, character/1041.json:275-277 and 1960-2036
it.each([0, 1, 2])(
  'shows the unlocked Basic Attacks at Potential Lv. %i',
  (potential) => {
    const view = renderSheet(key, { potential })
    expect(
      view.getByRole('heading', { name: 'Basic Attack: Fire Suppression' })
    ).toBeTruthy()
    expect(
      view.queryAllByRole('heading', { name: 'Basic Attack: Fire Assault' })
    ).toHaveLength(potential ? 1 : 0)
  }
)

// HakushinData c89ce79, character/1041.json:1890-1891
it('shows one Mindscape 2 row for all three attack types', () => {
  const view = renderSheet(key, { mindscape: 2, conds: { m2_stacks: 12 } })
  const label = 'Basic Attack, Dash Attack, and Dodge Counter DMG'
  const section = 'Scorching Convergence'
  expect(rows(view, label)).toEqual([{ section, value: 36 }])
  const inSection = sectionRows(view, section)
  expect(inSection).toHaveLength(1)
})
