import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { own, ownBuff } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render, within } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Dialyn_gen.json'
import english from '../../../localization/assets/locales/en/char_Dialyn.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section } from './cissiaTestFixture'
import { incompleteCharSheets } from './incompleteSheets'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key: CharacterKey = 'Dialyn'
setupVelinaSheet([key, 'Billy', 'Yixuan', 'Nicole'])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Dialyn_gen', generated)
  i18n.addResourceBundle('en', 'char_Dialyn', english)
})

const ability = 'Additional Ability: External Line'
const title =
  'EX Special Attack: Rock, Scissors, and Paper! Base DMG from the previous squad member'

const dialynSheet = (squad: CharacterKey[]) =>
  render(
    <VelinaSheet
      main={key}
      calc={calc(key, {
        squad,
        squadMember: {
          Billy: [ownBuff.combat.atk.add(5000)],
          Yixuan: [ownBuff.combat.sheerForce.add(5000)],
        },
      })}
    >
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )

/** The bonus on Dialyn's sheet with this squad after her */
function bonus(squad: CharacterKey[]) {
  const view = dialynSheet(squad)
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
  const view = dialynSheet(['Nicole', 'Billy'])
  const note = view.getByText(
    'Dialyn is first in the squad on this page, so the previous squad member is the last teammate. The bonus is 0 unless they are an Attack or Rupture Agent.'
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
