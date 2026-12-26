import { expect, it } from 'vitest'
import {
  label,
  renderSheet,
  rowTexts,
  Sheet,
  setupSheets,
} from './sheetTestUtils'

setupSheets('StarlightBilly')

const coreSetting = label(
  'Used Special Attack: Drive Suppression in the last 45s'
)
const coreValue = 'CRIT DMG increase'
const m4Setting = label(
  'Mindscape 4 stacks from using Special Attack: Drive Suppression (45s, refreshed by each use)'
)
const m4Value = 'Mindscape 4 CRIT DMG increase'

// ZZZ 3.4 text, HakushinData c89ce79, character/1531.json:1580 and 1690
it('shows the Core Passive CRIT DMG only while its setting is on', () => {
  const view = renderSheet('StarlightBilly')
  expect(view.getByText(coreSetting)).toBeTruthy()
  expect(view.queryByText(coreValue)).toBeNull()
  view.rerender(
    <Sheet agent="StarlightBilly" setup={{ conds: { driveSuppression: 1 } }} />
  )
  expect(rowTexts(view, coreValue)).toEqual([
    expect.stringMatching(/90(\.0)?%/),
  ])
})

it('shows the Mindscape 4 stacks and their CRIT DMG from Mindscape 4', () => {
  const view = renderSheet('StarlightBilly', { mindscape: 4 })
  expect(view.getByText(m4Setting)).toBeTruthy()
  expect(view.queryByText(m4Value)).toBeNull()
  view.rerender(
    <Sheet
      agent="StarlightBilly"
      setup={{ mindscape: 4, conds: { m4Stacks: 2 } }}
    />
  )
  expect(rowTexts(view, m4Value)).toEqual([expect.stringMatching(/16(\.0)?%/)])
})

it('hides the Mindscape 4 stacks below Mindscape 4, even with a saved value', () => {
  const view = renderSheet('StarlightBilly', {
    mindscape: 3,
    conds: { m4Stacks: 2 },
  })
  expect(view.getByText(coreSetting)).toBeTruthy()
  expect(view.queryByText(m4Setting)).toBeNull()
  expect(view.queryByText(m4Value)).toBeNull()
})
