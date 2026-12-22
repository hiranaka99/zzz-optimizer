import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { label } from './nangongYuTestFixture'
import {
  setupStarlightBillySheet,
  starlightBillySheet,
} from './starlightBillyTestFixture'

setupStarlightBillySheet()

const billySheet = (mindscape: number, exSpecialHit: number) =>
  starlightBillySheet({ mindscape, conds: { exSpecialHit } })

const setting = label('Hit an enemy with an EX Special Attack in the last 45s')
const value = label('Physical Direct DMG RES Ignore')

// ZZZ 3.4 text, HakushinData c89ce79, character/1531.json#L1690
it('shows the M1 setting, and its RES ignore only while it is on', () => {
  const view = render(billySheet(1, 0))
  expect(view.getByText(setting)).toBeTruthy()
  expect(view.queryByText(value)).toBeNull()

  view.rerender(billySheet(1, 1))
  expect(view.getByText(value).closest('li')!.textContent).toMatch(/18(\.0)?%/)
})

it('hides the M1 setting and RES ignore below M1, even with a saved setting', () => {
  const view = render(billySheet(0, 1))
  expect(view.queryByText(setting)).toBeNull()
  expect(view.queryByText(value)).toBeNull()
})
