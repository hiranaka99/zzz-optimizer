import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { incompleteCharSheets } from './incompleteSheets'
import { label } from './nangongYuTestFixture'
import {
  setupStarlightBillySheet,
  starlightBillySheet,
} from './starlightBillyTestFixture'

setupStarlightBillySheet()

const coreSetting = label(
  'Used Special Attack: Drive Suppression in the last 45s'
)
const coreValue = 'CRIT DMG increase'
const m4Setting = label(
  'Mindscape 4 stacks from using Special Attack: Drive Suppression (45s, refreshed by each use)'
)
const m4Value = 'Mindscape 4 CRIT DMG increase'

const row = (view: ReturnType<typeof render>, title: string) =>
  view.getByText(title).closest('li')!.textContent

// ZZZ 3.4 text, HakushinData c89ce79, character/1531.json:1580 and 1690
it('shows the Core Passive CRIT DMG only while its setting is on', () => {
  const view = render(starlightBillySheet({ core: 6 }))
  expect(view.getByText(coreSetting)).toBeTruthy()
  expect(view.queryByText(coreValue)).toBeNull()
  view.rerender(
    starlightBillySheet({ core: 6, conds: { driveSuppression: 1 } })
  )
  expect(row(view, coreValue)).toMatch(/90(\.0)?%/)
})

it('shows the Mindscape 4 stacks and their CRIT DMG from Mindscape 4', () => {
  const view = render(starlightBillySheet({ mindscape: 4 }))
  expect(view.getByText(m4Setting)).toBeTruthy()
  expect(view.queryByText(m4Value)).toBeNull()
  view.rerender(starlightBillySheet({ mindscape: 4, conds: { m4Stacks: 2 } }))
  expect(row(view, m4Value)).toMatch(/16(\.0)?%/)
})

it('hides the Mindscape 4 stacks below Mindscape 4, even with a saved value', () => {
  const view = render(
    starlightBillySheet({ mindscape: 3, conds: { m4Stacks: 2 } })
  )
  expect(view.getByText(coreSetting)).toBeTruthy()
  expect(view.queryByText(m4Setting)).toBeNull()
  expect(view.queryByText(m4Value)).toBeNull()
})

it('warns only about the parts of the kit that are still missing', () => {
  expect(incompleteCharSheets.StarlightBilly).toEqual({
    note: 'The Additional Ability and the effects of Mindscapes 1, 2 and 6 are not modelled yet.',
    issues: [61],
  })
})
