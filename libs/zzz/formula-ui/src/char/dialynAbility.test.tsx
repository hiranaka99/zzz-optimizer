import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { own, ownBuff } from '@genshin-optimizer/zzz/formula'
import { within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { calc } from '../formulaTestUtils'
import { section } from './cissiaTestFixture'
import { dialynSheet, key, setupDialynSheet } from './dialynTestFixture'
import { incompleteCharSheets } from './incompleteSheets'

setupDialynSheet(['Billy', 'Yixuan', 'Nicole'])

const ability = 'Additional Ability: External Line'
const title =
  'EX Special Attack: Rock, Scissors, and Paper! Base DMG from the previous squad member'

const sheet = (squad: CharacterKey[]) =>
  dialynSheet({
    squad,
    squadMember: {
      Billy: [ownBuff.combat.atk.add(5000)],
      Yixuan: [ownBuff.combat.sheerForce.add(5000)],
    },
  })

/** The bonus on Dialyn's sheet with this squad after her */
function bonus(squad: CharacterKey[]) {
  const view = sheet(squad)
  const label = view.getByText(title)
  expect(section(view, label)).toBe(ability)
  const row = label.closest('li')!.textContent!.replace(title, '')
  view.unmount()
  return Number(row.replace(/[^\d.]/g, ''))
}

it('shows the bonus of the last teammate, and 0 if it is not an Attack or Rupture Agent', () => {
  const stat = (member: CharacterKey, q: 'atk' | 'sheerForce') =>
    calc(key, { squad: [member] })
      .withTag({ src: member, dst: member })
      .compute(own.final[q]).val + 5000
  expect(bonus(['Nicole', 'Billy'])).toBeCloseTo(3.2 * stat('Billy', 'atk'), -1)
  expect(bonus(['Nicole', 'Yixuan'])).toBeCloseTo(
    4 * stat('Yixuan', 'sheerForce'),
    -1
  )
  expect(bonus(['Billy', 'Nicole'])).toBe(0)
  expect(bonus([])).toBe(0)
})

it('says who the previous squad member is, without asking for their stats', () => {
  const view = sheet(['Nicole', 'Billy'])
  const note = view.getByText(
    'Dialyn is first in the squad on this page, so the previous squad member is the last teammate. The bonus is 0 unless they are an Attack or Rupture Agent. Set their own ATK and Sheer Force buffs on their teammate card.'
  )
  expect(section(view, note)).toBe(ability)
  // Only Malicious Complaint and Overwhelmingly Positive are left to set
  expect(view.queryAllByRole('textbox')).toEqual([])
  expect(view.queryAllByRole('spinbutton')).toEqual([])
  expect(
    within(view.container).queryByText(/Previous (Teammate|Member)/)
  ).toBeNull()
})

it('has no incomplete-sheet warning', () => {
  expect(incompleteCharSheets.Dialyn).toBeUndefined()
})
