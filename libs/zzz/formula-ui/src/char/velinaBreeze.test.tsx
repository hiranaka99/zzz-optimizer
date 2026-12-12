import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  enemy,
  own,
  ownBuff,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { render, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Velina'
setupVelinaSheet([key])

// #141, Testing Decisions. At 2.87 only the DMG bonus has reached its cap.
it.each([
  [1.2, '0%', '0'],
  [2.87, '35%', '83.50'],
  [2.88, '35%', '84'],
] as const)(
  'shows both Breeze in Bloom fields at %f initial Energy Regen',
  (regen, dmg, mastery) => {
    const calc = zzzCalculatorWithEntries([
      ...teamData([key]),
      ...withMember(
        key,
        ...charTagMapNodeEntries(initialCharacterData(key)),
        ownBuff.initial.enerRegen.add(regen - 1.2)
      ),
      own.common.critMode.add('avg'),
      enemy.common.def.add(953),
      enemy.common.unstun_.add(1),
    ])
    const view = render(<VelinaSheet calc={calc} />)

    function expectField(label: string, value: string) {
      const row = view.getByText(label).closest('li')!
      expect(within(row).getByText(value)).toBeTruthy()
    }
    expectField('DMG Bonus from initial Energy Regen', dmg)
    expectField('Anomaly Mastery from initial Energy Regen', mastery)
  }
)
