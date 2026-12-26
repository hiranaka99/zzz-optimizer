import { own } from '@genshin-optimizer/zzz/formula'
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { calc } from '../formulaTestUtils'
import { Sheet, sectionRows, setupSheets } from './sheetTestUtils'

const key = 'Ben'
const m2 = 'Offense Through Defense'

setupSheets(key)

/** The rows in the Mindscape 2 section of Ben's sheet, and his in-combat DEF */
function m2Section(mindscape: number) {
  const ben = calc(key, { mindscape })
  const view = render(<Sheet agent={key} calc={ben} />)
  return {
    def: ben.withTag({ src: key, dst: key }).compute(own.final.def).val,
    rows: sectionRows(view, m2),
  }
}

// ZZZ 3.4 text: https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1121.json#L1533
it.each([2, 6])(
  'shows the Block Counter bonus as the only row of Mindscape 2 at Mindscape %i',
  (mindscape) => {
    const { def, rows } = m2Section(mindscape)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toContain('Block Counter Flat DMG (DEF)')
    const value = Number(rows[0]!.replace(/,/g, '').match(/[\d.]+$/)?.[0])
    expect(Math.abs(value - 3 * def)).toBeLessThan(1)
  }
)

it('hides the Block Counter bonus below Mindscape 2', () => {
  expect(m2Section(1).rows).toEqual([])
})
