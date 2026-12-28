import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { fireEvent, render, within } from '@testing-library/react'
import { beforeAll, expect, it, vi } from 'vitest'
import { condValues, Sheet, setupSheets } from './sheetTestUtils'

const key = 'Velina'
setupSheets(key)
// Include zero-value rows so locked fields cannot pass just because they have no effect.
beforeAll(() => {
  vi.stubEnv('NODE_ENV', 'development')
})

const now = 'EX Special Attack started within the last 40s'
const stored = 'Velina’s Wind buildup with M4 active (%)'

it('reads the untargeted share even when an older targeted value comes first', () => {
  const [share] = condValues(key, { windBuildupAtk: 0.25 })
  const view = render(
    <Sheet
      agent={key}
      setup={{ mindscape: 4 }}
      values={[{ ...share, dst: key, condValue: 1 }, share]}
    />
  )
  expect(view.getByLabelText(stored)).toBe(view.getByDisplayValue('25'))
})

it('restores both M4 choices after unlocking and updates the bonuses separately', () => {
  const selections: Record<string, number> = {}
  const update: SetConditionalFunc = (owner, name, src, dst, value) => {
    expect([owner, src, dst]).toEqual([key, key, null])
    selections[name] = value
  }
  const sheet = (mindscape: number) => (
    <Sheet
      agent={key}
      setup={{ mindscape, conds: selections }}
      update={update}
    />
  )
  const view = render(sheet(4))
  const show = (mindscape: number) => view.rerender(sheet(mindscape))
  function toggle(name: string) {
    fireEvent.click(view.getByRole('button', { name }))
    show(4)
  }
  function setShare(percent: string) {
    const input = view.getByLabelText(stored)
    fireEvent.change(input, { target: { value: percent } })
    fireEvent.blur(input)
    show(4)
  }
  function checkBonus(label: string, bonus: number) {
    const row = view.getByText(label).closest('li')!
    expect(within(row).getByText(`${bonus}%`)).toBeTruthy()
  }

  toggle(now)
  checkBonus('Current ATK bonus', 15)
  expect(view.getByLabelText(stored).getAttribute('inputmode')).toBe('decimal')
  setShare('100')
  checkBonus('Weighted ATK bonus', 15)
  setShare('37.4')
  checkBonus('Weighted ATK bonus', 5.61)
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
    show(mindscape)
    checkBonus('Current ATK bonus', 15)
    expect(view.getByDisplayValue('37.4')).toBeTruthy()
    checkBonus('Weighted ATK bonus', 5.61)
  }
  toggle(now)
  expect(view.getByRole('button', { name: now, pressed: false })).toBeTruthy()
  checkBonus('Weighted ATK bonus', 5.61)
  setShare('0')
  expect(view.getByLabelText(stored).getAttribute('value')).toBe('0')
})
