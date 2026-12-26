import { expect, it } from 'vitest'
import { label, renderSheet, Sheet, setupSheets } from './sheetTestUtils'

setupSheets('NangongYu')

const settingLabel =
  'Hit an enemy with Basic Attack: Adorable Explosive Impact or an EX Special Attack in the last 30s'

// ZZZ 3.4 Core F text, HakushinData c89ce79, character/1511.json:1472
it('shows the Core Passive stats, and the 30s buff only while its setting is on', () => {
  const view = renderSheet('NangongYu')
  const row = (title: string) =>
    view.getByText(title).closest('li')!.textContent
  expect(row('Anomaly Proficiency')).toContain('120')
  // 90 base + 36 from Core F is 126 initial Anomaly Mastery, 16 over 110
  expect(row('Impact from initial Anomaly Mastery')).toContain('16')
  expect(view.getByText(label(settingLabel))).toBeTruthy()

  const buffs = {
    'Anomaly Buildup Rate increase': '35',
    'Daze increase': '20',
    'Squad DMG Bonus': '25',
  }
  for (const title of Object.keys(buffs))
    expect(view.queryByText(title)).toBeNull()
  view.rerender(<Sheet agent="NangongYu" setup={{ conds: { coreBuff: 1 } }} />)
  for (const [title, value] of Object.entries(buffs))
    expect(row(title)).toMatch(new RegExp(`${value}(\\.0)?%`))
})
