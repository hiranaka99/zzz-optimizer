import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { label, rowTexts, Sheet, setupSheets } from './sheetTestUtils'

const key = 'Norma'
setupSheets(key, 'Ellen')

const sheet = (mindscape: number, conds: Record<string, number>) => (
  <Sheet
    agent={key}
    setup={{ mindscape, conds, squad: ['Ellen'], skillLevel: 1 }}
  />
)

it('labels the Ability settings and shows their fields only when on', () => {
  const view = render(sheet(0, {}))
  expect(
    view.getAllByText(label('Tech Divide stacks on the enemy')).length
  ).toBe(1)
  expect(view.getByText(label('En-Nah Barrage is active'))).toBeTruthy()
  for (const title of [
    'Tech Divide Stun DMG Multiplier',
    'En-Nah Barrage ATK',
    'En-Nah Barrage squad DMG Bonus',
  ])
    expect(view.queryByText(title)).toBeNull()

  view.rerender(sheet(0, { techDivide: 10, enNahBarrage: 1 }))
  expect(rowTexts(view, 'Tech Divide Stun DMG Multiplier')).toEqual([
    expect.stringContaining('30%'),
  ])
  expect(rowTexts(view, 'En-Nah Barrage ATK')).toEqual([
    expect.stringContaining('870'),
  ])
  expect(rowTexts(view, 'En-Nah Barrage squad DMG Bonus')).toEqual([
    expect.stringContaining('20%'),
  ])
})

it('repeats the Tech Divide setting under M2 with the doubled value', () => {
  const view = render(sheet(2, { techDivide: 10 }))
  expect(
    view.getAllByText(label('Tech Divide stacks on the enemy')).length
  ).toBe(2)
  const rows = rowTexts(view, 'Tech Divide Stun DMG Multiplier')
  expect(rows.length).toBe(2)
  for (const row of rows) expect(row).toContain('60%')
})

it('labels the M1 RES reduction after a warhead hit', () => {
  const view = render(sheet(1, { warheadHit: 1 }))
  expect(rowTexts(view, 'Enemy All-Attribute DMG RES reduction')).toEqual([
    expect.stringContaining('15%'),
  ])
})
