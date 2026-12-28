import type { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { mindscapes } from '../../../dm-localization/assets/locales/en/char_NangongYu_gen.json'
import {
  label,
  renderSheet,
  rows,
  Sheet,
  section,
  setupSheets,
} from './sheetTestUtils'

setupSheets('NangongYu')

const row = (view: ReturnType<typeof render>, title: string) =>
  view.getByText(title).closest('li')!.textContent

const charging = 'Adorable Explosive Impact Daze increase'
const m1 = 'Enemy All-Attribute DMG RES reduction'
const m4Prof = 'Mindscape 4 Anomaly Proficiency'
const m4Buildup = 'Adorable Explosive Impact Anomaly Buildup increase'
const m6 = 'Daze increase of all attacks'

// ZZZ 3.4 text, HakushinData c89ce79, character/1511.json:278 and 1582
it('shows the precise charging Daze only while its setting is on', () => {
  const view = renderSheet('NangongYu')
  expect(
    view.getByText(
      label('Basic Attack: Adorable Explosive Impact uses precise charging')
    )
  ).toBeTruthy()
  expect(view.queryByText(charging)).toBeNull()
  view.rerender(
    <Sheet agent="NangongYu" setup={{ conds: { preciseCharging: 1 } }} />
  )
  expect(row(view, charging)).toMatch(/20(\.0)?%/)
})

it('shows the Mindscape settings and values once unlocked', () => {
  const view = renderSheet('NangongYu', { mindscape: 6 })
  const setting = view.getByText(
    label(
      'Hit an enemy with Basic Attack: Adorable Explosive Impact or an EX Special Attack in the last 40s'
    )
  )
  expect(section(view, setting)).toBe(mindscapes[1].name)
  expect(view.queryByText(m1)).toBeNull()
  expect(section(view, view.getByText(m4Prof))).toBe(mindscapes[4].name)
  expect(row(view, m4Prof)).toContain('40')
  expect(rows(view, m4Buildup)).toEqual([
    { section: mindscapes[4].name, value: 35 },
  ])
  expect(rows(view, m6)).toEqual([{ section: mindscapes[6].name, value: 50 }])
  view.rerender(
    <Sheet agent="NangongYu" setup={{ mindscape: 6, conds: { m1Debuff: 1 } }} />
  )
  expect(rows(view, m1)).toEqual([{ section: mindscapes[1].name, value: 18 }])
})
