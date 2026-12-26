import { afterEach, expect, it, vi } from 'vitest'
import { renderSheet, rows, setupSheets } from './sheetTestUtils'

const section = 'Potential Awakening: Focus'
const label =
  'Potential Awakening: Focus active, for 12s after an EX Special Attack, Chain Attack or Ultimate'
const combatAtk = 'Combat ATK%'
const resIgn = 'Electric Dash Direct DMG RES Ignore'

setupSheets('Harumasa')
afterEach(() => {
  vi.unstubAllEnvs()
})

// HakushinData c89ce79, character/1201.json:2119-2160
it.each([
  { potential: 2, atk_: 4, resIgn_: 5 },
  { potential: 3, atk_: 6, resIgn_: 7.5 },
  { potential: 6, atk_: 12, resIgn_: 15 },
])(
  'shows Focus with both of its buffs at Potential Lv. $potential',
  ({ potential, atk_, resIgn_ }) => {
    const view = renderSheet('Harumasa', { potential, conds: { focus: 1 } })
    expect(view.getAllByRole('button', { name: label })).toHaveLength(1)
    expect(rows(view, combatAtk)).toEqual([{ section, value: atk_ }])
    expect(rows(view, resIgn)).toEqual([{ section, value: resIgn_ }])
  }
)

it.each([0, 1])('hides the whole section at Potential Lv. %i', (potential) => {
  // Zero rows show in development, so they can't pass for a hidden section
  vi.stubEnv('NODE_ENV', 'development')
  const view = renderSheet('Harumasa', { potential, conds: { focus: 1 } })
  expect(view.queryByRole('button', { name: label })).toBeNull()
  expect(view.queryByText(section)).toBeNull()
  expect(view.queryByRole('heading', { name: 'Potential' })).toBeNull()
  expect(rows(view, combatAtk)).toEqual([])
  expect(rows(view, resIgn)).toEqual([])
})

it('keeps the section with Focus off from Potential Lv. 2', () => {
  const view = renderSheet('Harumasa', { potential: 2, conds: { focus: 0 } })
  expect(view.getByRole('heading', { name: 'Potential' })).toBeTruthy()
  expect(view.getByRole('button', { name: label })).toBeTruthy()
  expect(rows(view, combatAtk)).toEqual([])
  expect(rows(view, resIgn)).toEqual([])
})
