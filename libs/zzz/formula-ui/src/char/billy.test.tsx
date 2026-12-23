import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { fireEvent, render } from '@testing-library/react'
import { beforeAll, expect, it, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Billy_gen.json'
import english from '../../../localization/assets/locales/en/char_Billy.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { label } from './nangongYuTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Billy'
setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Billy_gen', generated)
  i18n.addResourceBundle('en', 'char_Billy', english)
})

/** Billy's sheet at level 60, Core 6 */
function billySheet(
  mindscape: number,
  conds: Record<string, number> = {},
  update?: SetConditionalFunc
) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core: 6,
        mindscape,
      })
    ),
    own.common.critMode.add('nonCrit'),
    ...Object.entries(conds).map(([name, value]) =>
      conditionalEntries(key, key, null)(name, value)
    ),
  ])
  const values = Object.entries(conds).map(([condKey, condValue]) => ({
    sheet: key,
    condKey,
    src: key,
    dst: null,
    condValue,
  }))
  return (
    <VelinaSheet main={key} calc={calc} values={values} update={update}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}

// ZZZ 3.4 text, HakushinData c89ce79, character/1081.json#L1524
it('shows the Crouching Shot toggle, and its DMG Bonus only while it is on', () => {
  const toggle = label(
    'Entered Crouching Shot during his Basic Attack, and has not moved, returned to standby, or been knocked back or launched since'
  )
  const value = 'Crouching Shot DMG increase'
  const update = vi.fn()
  const view = render(billySheet(0, {}, update))
  expect(view.queryByText(value)).toBeNull()
  fireEvent.click(view.getByText(toggle).closest('button')!)
  expect(update).toHaveBeenCalledWith(key, 'crouchingShot', key, null, 1)

  view.rerender(billySheet(0, { crouchingShot: 1 }))
  expect(view.getByText(value).closest('li')!.textContent).toMatch(/50(\.0)?%/)
})

const tiers = [
  'Farther than 20m from the enemy',
  'Within 20m of the enemy',
  'Within 15m of the enemy',
  'Within 10m of the enemy',
  'Within 5m of the enemy',
]

// Distances and steps: see `m4_proximity` in formula's `sheets/Billy.ts`
it('picks the M4 distance from five tiers, closer ones giving more CRIT Rate', () => {
  const update = vi.fn()
  const view = render(billySheet(4, {}, update))
  expect(view.queryByText('Distance from target')).toBeNull()

  fireEvent.click(view.getByRole('button', { name: tiers[0] }))
  expect(view.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(
    tiers
  )
  fireEvent.click(view.getByRole('menuitem', { name: tiers[4] }))
  expect(update).toHaveBeenCalledWith(key, 'm4_proximity', key, null, 4)

  tiers.forEach((tier, i) => {
    if (!i) return
    view.rerender(billySheet(4, { m4_proximity: i }))
    const button = view.getByText(tier, { selector: 'button' })
    expect(button.parentElement!.textContent).toMatch(
      new RegExp(`${8 * i}(\\.0)?%`)
    )
  })
})
