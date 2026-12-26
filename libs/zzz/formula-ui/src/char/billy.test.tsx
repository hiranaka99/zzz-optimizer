import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { fireEvent, render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Setup } from '../formulaTestUtils'
import { label, rows, Sheet, setupSheets } from './sheetTestUtils'

const key = 'Billy'

setupSheets(key)

/** Billy's sheet at level 60 and Core F */
const billySheet = (setup: Setup, update?: SetConditionalFunc) => (
  <Sheet agent={key} setup={setup} update={update} />
)

// ZZZ 3.4 text, HakushinData c89ce79, character/1081.json#L1524
it('shows the Crouching Shot toggle, and its DMG Bonus only while it is on', () => {
  const update = vi.fn()
  const view = render(billySheet({}, update))
  expect(rows(view, 'DMG Bonus')).toEqual([])
  const toggle = label(
    'Entered Crouching Shot during his Basic Attack, and has not moved, returned to standby, been knocked back or launched, or switched out since'
  )
  fireEvent.click(view.getByText(toggle).closest('button')!)
  expect(update).toHaveBeenCalledWith(key, 'crouchingShot', key, null, 1)

  view.rerender(billySheet({ conds: { crouchingShot: 1 } }))
  expect(rows(view, 'DMG Bonus')).toEqual([
    { section: 'Core Passive: Steady Shot', value: 50 },
  ])
})

// Distances and steps: see `m4_proximity` in formula's `sheets/Billy.ts`
it('picks the M4 distance from five tiers, closer ones giving more CRIT Rate', () => {
  const tiers = [
    'Farther than 20m from the enemy',
    'Within 20m of the enemy',
    'Within 15m of the enemy',
    'Within 10m of the enemy',
    'Within 5m of the enemy',
  ]
  const update = vi.fn()
  const view = render(billySheet({ mindscape: 4 }, update))
  expect(view.queryByText('Distance from target')).toBeNull()

  fireEvent.click(view.getByRole('button', { name: tiers[0] }))
  expect(view.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(
    tiers
  )
  fireEvent.click(view.getByRole('menuitem', { name: tiers[4] }))
  expect(update).toHaveBeenCalledWith(key, 'm4_proximity', key, null, 4)

  view.unmount()

  for (const m4_proximity of [1, 2, 3, 4]) {
    const view = render(billySheet({ mindscape: 4, conds: { m4_proximity } }))
    expect(view.getByRole('button', { name: tiers[m4_proximity] })).toBeTruthy()
    expect(rows(view, 'EX Special CRIT Rate')).toEqual([
      { section: 'Starlight Ballistics', value: 8 * m4_proximity },
    ])
    view.unmount()
  }
})
