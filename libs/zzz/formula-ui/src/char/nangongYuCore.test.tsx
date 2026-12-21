import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { incompleteCharSheets } from './incompleteSheets'
import {
  label,
  nangongYuSheet,
  setupNangongYuSheet,
} from './nangongYuTestFixture'

setupNangongYuSheet()

const settingLabel =
  'Hit an enemy with Basic Attack: Adorable Explosive Impact or an EX Special Attack in the last 30s'

// ZZZ 3.4 Core F text, HakushinData c89ce79, character/1511.json:1472
it('shows the Core Passive stats, and the 30s buff only while its setting is on', () => {
  const view = render(nangongYuSheet({ core: 6 }))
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
  view.rerender(nangongYuSheet({ core: 6, conds: { coreBuff: 1 } }))
  for (const [title, value] of Object.entries(buffs))
    expect(row(title)).toMatch(new RegExp(`${value}(\\.0)?%`))
})

it('warns only about the parts of the kit that are still missing', () => {
  expect(incompleteCharSheets.NangongYu).toEqual({
    note: 'The Vibrato Abloom, Polarity Disorder, Mindscape 2’s Vibrato and Polarity Disorder effects, and the Mindscape 6 Abloom are not modelled yet.',
    issues: [55],
  })
})
