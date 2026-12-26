import { ownBuff } from '@genshin-optimizer/zzz/formula'
import { within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { renderSheet, setupSheets } from './sheetTestUtils'

setupSheets('Velina')

// Worked examples in #141. At 2.87 only the DMG bonus has reached its cap.
it.each([
  [1.2, '0%', '0'],
  [2.87, '35%', '83.50'],
  [2.88, '35%', '84'],
] as const)(
  'shows both Breeze in Bloom fields at %f initial Energy Regen',
  (regen, dmg, mastery) => {
    const view = renderSheet('Velina', {
      member: [ownBuff.initial.enerRegen.add(regen - 1.2)],
    })

    function expectField(label: string, value: string) {
      const row = view.getByText(label).closest('li')!
      expect(within(row).getByText(value)).toBeTruthy()
    }
    expectField('DMG Bonus from initial Energy Regen', dmg)
    expectField('Anomaly Mastery from initial Energy Regen', mastery)
  }
)
