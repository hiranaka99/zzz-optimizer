import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { incompleteCharSheets } from './incompleteSheets'
import { label } from './nangongYuTestFixture'
import {
  setupStarlightBillySheet,
  starlightBillySheet,
} from './starlightBillyTestFixture'

setupStarlightBillySheet()

const setting = label(
  'Brilliant Starlight stacks consumed by the Ultimate or Basic Attack: Full-Throttle Starlight'
)
const sheerDmg = 'Full-Throttle Starlight and Ultimate Sheer DMG increase'
const extraDmg =
  'Full-Throttle Starlight and Ultimate final hit • Extra Physical DMG from Sheer Force'

/** The text of every row with this title */
const rows = (view: ReturnType<typeof render>, title: string) =>
  view.queryAllByText(title).map((el) => el.closest('li')!.textContent)

// ZZZ 3.4 text, HakushinData c89ce79, character/1531.json#L1690
it('shows the Mindscape 6 Sheer DMG, and the extra DMG of the stacks used', () => {
  const view = render(starlightBillySheet({ mindscape: 6 }))
  expect(view.getByText(setting)).toBeTruthy()
  expect(rows(view, sheerDmg)).toEqual([expect.stringMatching(/18(\.0)?%/)])
  expect(rows(view, extraDmg)).toEqual([])
  for (const [brilliantStarlight, value] of [
    [1, /\D100(\.0)?%/],
    [2, /\D200(\.0)?%/],
  ] as const) {
    view.rerender(
      starlightBillySheet({ mindscape: 6, conds: { brilliantStarlight } })
    )
    expect(rows(view, extraDmg)).toEqual([expect.stringMatching(value)])
  }
})

it('hides the Mindscape 6 effects below Mindscape 6, even with a saved setting', () => {
  const view = render(
    starlightBillySheet({ mindscape: 5, conds: { brilliantStarlight: 2 } })
  )
  expect(view.queryByText(setting)).toBeNull()
  expect(rows(view, sheerDmg)).toEqual([])
  expect(rows(view, extraDmg)).toEqual([])
})

it('no longer warns that the sheet is incomplete', () => {
  expect(incompleteCharSheets.StarlightBilly).toBeUndefined()
})
