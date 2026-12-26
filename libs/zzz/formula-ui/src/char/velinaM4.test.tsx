import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { own } from '@genshin-optimizer/zzz/formula'
import { fireEvent, render, within } from '@testing-library/react'
import { beforeAll, expect, it, vi } from 'vitest'
import { calc } from '../formulaTestUtils'
import { Sheet, setupSheets } from './sheetTestUtils'

const key = 'Velina'
setupSheets(key)
// Include zero-value rows so locked fields cannot pass just because they have no effect.
beforeAll(() => {
  vi.stubEnv('NODE_ENV', 'development')
})

const now = 'EX Special Attack started within the last 40s'
const stored = 'Velina’s Wind buildup with M4 active (%)'

function sheet(
  mindscape: number,
  selections: Record<string, number>,
  update: SetConditionalFunc
) {
  const setup = { mindscape, conds: selections }
  const view = calc(key, setup)
  const targets = view.listFormulas(own.listing.formulas)
  const damage = (name: string) =>
    view.compute(targets.find(({ tag }) => tag.name === name)!).val
  return {
    direct: damage('standardDmgInst'),
    wind: damage('anomalyDmgInst'),
    content: <Sheet agent={key} setup={setup} calc={view} update={update} />,
  }
}

it('compares both M4 fields with Optimize and retains both choices while locked', () => {
  const selections: Record<string, number> = {}
  const update: SetConditionalFunc = (owner, name, src, dst, value) => {
    expect([owner, src, dst]).toEqual([key, key, null])
    selections[name] = value
  }
  const off = sheet(4, selections, update)
  const view = render(off.content)
  function show(mindscape: number) {
    const next = sheet(mindscape, selections, update)
    view.rerender(next.content)
    return next
  }
  function toggle(name: string) {
    fireEvent.click(view.getByRole('button', { name }))
    return show(4)
  }
  function setShare(percent: string) {
    const input = view.getByLabelText(stored)
    fireEvent.change(input, { target: { value: percent } })
    fireEvent.blur(input)
    return show(4)
  }
  function checkBonus(label: string, ratio: number, bonus = 15) {
    const row = view.getByText(label).closest('li')!
    expect(ratio).toBeCloseTo(1 + bonus / 100, 6)
    expect(within(row).getByText(`${bonus}%`)).toBeTruthy()
  }

  const live = toggle(now)
  checkBonus('Current ATK bonus', live.direct / off.direct)
  expect(live.wind).toBe(off.wind)
  expect(view.getByLabelText(stored).getAttribute('inputmode')).toBe('decimal')
  const full = setShare('100')
  checkBonus('Weighted ATK bonus', full.wind / off.wind)
  const partial = setShare('37.4')
  checkBonus('Weighted ATK bonus', partial.wind / off.wind, 5.61)
  expect(partial.direct).toBe(live.direct)
  for (const mindscape of [3, 2, 1, 0]) {
    show(mindscape)
    expect(view.container.textContent).toContain('Tea Party Tribunal')
    expect(view.container.textContent).toContain(
      'her ATK increases by 15% for 40s'
    )
    expect(view.queryByRole('button', { name: now })).toBeNull()
    expect(view.queryByLabelText(stored)).toBeNull()
    expect(view.queryByText('Current ATK bonus')).toBeNull()
    expect(view.queryByText('Weighted ATK bonus')).toBeNull()
  }
  for (const mindscape of [6, 5, 4]) {
    const restored = show(mindscape)
    checkBonus('Current ATK bonus', restored.direct / off.direct)
    expect(view.getByDisplayValue('37.4')).toBeTruthy()
    checkBonus('Weighted ATK bonus', restored.wind / off.wind, 5.61)
  }
  const expired = toggle(now)
  expect(expired.direct).toBe(off.direct)
  expect(expired.wind).toBe(partial.wind)
  expect(setShare('0').wind).toBe(off.wind)
})
