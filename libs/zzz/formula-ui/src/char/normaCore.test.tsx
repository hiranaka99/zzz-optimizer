import { own, ownBuff } from '@genshin-optimizer/zzz/formula'
import { within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { calc } from '../formulaTestUtils'
import { renderSheet, setupSheets } from './sheetTestUtils'

const key = 'Norma'
setupSheets(key)

it('shows the Core Passive CRIT DMG, Daze and ATK fields', () => {
  const crit_ = calc(key, {}).compute(own.initial.crit_).val
  const view = renderSheet(key, {
    member: [
      // Initial CRIT Rate 70%, and 500 Sheer Force from a squad buff
      ownBuff.initial.crit_.add(0.7 - crit_),
      ownBuff.combat.sheerForce.add(500),
    ],
  })

  function expectField(label: string, value: string) {
    const row = view.getByText(label).closest('li')!
    expect(within(row).getByText(value)).toBeTruthy()
  }
  // (0.7 − 0.5) × 1.7 and × 0.8 at Core F; 500 × 1.25
  expectField('CRIT DMG from initial CRIT Rate', '34%')
  expectField(
    'EX Special Attack, Special Attack and Ultimate Daze from initial CRIT Rate',
    '16.0%'
  )
  expectField('ATK from Sheer Force', '625')
})
