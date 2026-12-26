import { expect, it } from 'vitest'
import { renderSheet, rows, setupSheets } from './sheetTestUtils'

const key = 'Nicole'

setupSheets(key, 'ZhuYuan')

// "all units deal 25% more Ether DMG" (char_Nicole_gen.json ability)
it('shows the Additional Ability as Ether DMG Bonus, not as DMG Bonus', () => {
  const view = renderSheet(key, {
    conds: { bulletsOrFieldHit: 1 },
    squad: ['ZhuYuan'],
  })
  expect(rows(view, 'Ether DMG Bonus')).toEqual([
    { section: 'Additional Ability: Hare of Many Burrows', value: 25 },
  ])
  expect(rows(view, 'DMG Bonus')).toEqual([])
})
