import type { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { label, renderSheet, Sheet, setupSheets } from './sheetTestUtils'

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
  expect(
    view.getByText(
      label(
        'Hit an enemy with Basic Attack: Adorable Explosive Impact or an EX Special Attack in the last 40s'
      )
    )
  ).toBeTruthy()
  expect(view.queryByText(m1)).toBeNull()
  expect(row(view, m4Prof)).toContain('40')
  expect(row(view, m4Buildup)).toMatch(/35(\.0)?%/)
  expect(row(view, m6)).toMatch(/50(\.0)?%/)
  view.rerender(
    <Sheet agent="NangongYu" setup={{ mindscape: 6, conds: { m1Debuff: 1 } }} />
  )
  expect(row(view, m1)).toMatch(/18(\.0)?%/)
})

it('shows no Mindscape value below its Mindscape, even with a saved setting', () => {
  const view = renderSheet('NangongYu', { conds: { m1Debuff: 1 } })
  for (const title of [m1, m4Prof, m4Buildup, m6]) {
    const shown = view.queryByText(title)?.closest('li')?.textContent
    if (shown) expect(shown.replace(title, '')).toMatch(/^\D*0(\.0+)?%?$/)
  }
})
