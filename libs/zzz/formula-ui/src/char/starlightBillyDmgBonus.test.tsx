import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { label } from './nangongYuTestFixture'
import {
  setupStarlightBillySheet,
  starlightBillySheet,
} from './starlightBillyTestFixture'

// A Stun Agent, so the Additional Ability is active
const teammates = ['Anby' as const]
setupStarlightBillySheet(teammates)

const starlightSetting = label(
  "Starlight stacks from hitting an enemy with EX Special Attack: Cool Wheelie, the 4th hit of Basic Attack: Knight's Technique, a Chain Attack or an Ultimate (45s)"
)
const starlightValues = [
  'Chain Attack DMG increase',
  'Ultimate DMG increase',
  'EX Special Attack DMG increase',
  'Full-Throttle Starlight DMG increase',
]
const turbochargedSetting = label(
  'EX Special Attack: Cool Wheelie consumed Turbocharged'
)
const m2Dmg = 'Full-Throttle Starlight, Cool Wheelie and Ultimate DMG increase'
const turbochargedCritDmg = 'Turbocharged Cool Wheelie CRIT DMG increase'

/** The text of every row with this title */
const rows = (view: ReturnType<typeof render>, title: string) =>
  view.queryAllByText(title).map((el) => el.closest('li')!.textContent)

// ZZZ 3.4 text, HakushinData c89ce79, character/1531.json:1580 and 1690
it('shows the Starlight stacks and the DMG increase of each kind of skill', () => {
  const view = render(starlightBillySheet({ teammates }))
  expect(view.getByText(starlightSetting)).toBeTruthy()
  for (const title of starlightValues) expect(rows(view, title)).toEqual([])
  view.rerender(starlightBillySheet({ teammates, conds: { starlight: 2 } }))
  for (const title of starlightValues)
    expect(rows(view, title)).toEqual([expect.stringMatching(/40(\.0)?%/)])
})

it('shows no Starlight DMG increase without a matching teammate', () => {
  const view = render(starlightBillySheet({ conds: { starlight: 2 } }))
  for (const title of starlightValues) expect(rows(view, title)).toEqual([])
})

it('shows the Mindscape 2 DMG increase, and its CRIT DMG while Turbocharged', () => {
  const view = render(starlightBillySheet({ mindscape: 2 }))
  expect(view.getByText(turbochargedSetting)).toBeTruthy()
  expect(rows(view, m2Dmg)).toEqual([expect.stringMatching(/50(\.0)?%/)])
  expect(rows(view, turbochargedCritDmg)).toEqual([])
  view.rerender(
    starlightBillySheet({ mindscape: 2, conds: { turbocharged: 1 } })
  )
  expect(rows(view, turbochargedCritDmg)).toEqual([
    expect.stringMatching(/50(\.0)?%/),
  ])
})

it('hides the Mindscape 2 effects below Mindscape 2, even with a saved setting', () => {
  const view = render(
    starlightBillySheet({ mindscape: 1, conds: { turbocharged: 1 } })
  )
  expect(view.queryByText(turbochargedSetting)).toBeNull()
  expect(rows(view, m2Dmg)).toEqual([])
  expect(rows(view, turbochargedCritDmg)).toEqual([])
})
