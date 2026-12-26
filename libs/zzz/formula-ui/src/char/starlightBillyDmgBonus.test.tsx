import { expect, it } from 'vitest'
import {
  label,
  renderSheet,
  rowTexts,
  Sheet,
  setupSheets,
} from './sheetTestUtils'

// A Stun Agent, so the Additional Ability is active
const teammates = ['Anby' as const]
setupSheets('StarlightBilly', ...teammates)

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

// ZZZ 3.4 text, HakushinData c89ce79, character/1531.json:1580 and 1690
it('shows the Starlight stacks and the DMG increase of each kind of skill', () => {
  const view = renderSheet('StarlightBilly', { squad: teammates })
  expect(view.getByText(starlightSetting)).toBeTruthy()
  for (const title of starlightValues) expect(rowTexts(view, title)).toEqual([])
  view.rerender(
    <Sheet
      agent="StarlightBilly"
      setup={{ squad: teammates, conds: { starlight: 2 } }}
    />
  )
  for (const title of starlightValues)
    expect(rowTexts(view, title)).toEqual([expect.stringMatching(/40(\.0)?%/)])
})

it('shows no Starlight DMG increase without a matching teammate', () => {
  const view = renderSheet('StarlightBilly', { conds: { starlight: 2 } })
  for (const title of starlightValues) expect(rowTexts(view, title)).toEqual([])
})

it('shows the Mindscape 2 DMG increase, and its CRIT DMG while Turbocharged', () => {
  const view = renderSheet('StarlightBilly', { mindscape: 2 })
  expect(view.getByText(turbochargedSetting)).toBeTruthy()
  expect(rowTexts(view, m2Dmg)).toEqual([expect.stringMatching(/50(\.0)?%/)])
  expect(rowTexts(view, turbochargedCritDmg)).toEqual([])
  view.rerender(
    <Sheet
      agent="StarlightBilly"
      setup={{ mindscape: 2, conds: { turbocharged: 1 } }}
    />
  )
  expect(rowTexts(view, turbochargedCritDmg)).toEqual([
    expect.stringMatching(/50(\.0)?%/),
  ])
})

it('hides the Mindscape 2 effects below Mindscape 2, even with a saved setting', () => {
  const view = renderSheet('StarlightBilly', {
    mindscape: 1,
    conds: { turbocharged: 1 },
  })
  expect(view.queryByText(turbochargedSetting)).toBeNull()
  expect(rowTexts(view, m2Dmg)).toEqual([])
  expect(rowTexts(view, turbochargedCritDmg)).toEqual([])
})
