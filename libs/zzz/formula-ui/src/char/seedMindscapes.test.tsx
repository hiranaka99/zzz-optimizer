import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { fireEvent } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderSheet, rows, section, setupSheets } from './sheetTestUtils'

const key = 'Seed'

setupSheets(key)

const seedSheet = (
  mindscape: number,
  energy_consumed: number,
  update?: SetConditionalFunc
) => renderSheet(key, { mindscape, conds: { energy_consumed } }, update)

const m2 = '"Light Absorption Technique"'
const slaughterBonus = 'Basic Attack: Falling Petals - Slaughter DMG Bonus'

// HakushinData c89ce79, character/1461.json, Talent 2
it('sets the Energy consumed up to 120 for up to 120% DMG Bonus on Slaughter', () => {
  const update = vi.fn()
  const view = seedSheet(2, 120, update)
  expect(rows(view, slaughterBonus)).toEqual([{ section: m2, value: 120 }])

  const slider = view.getByRole('slider', {
    name: 'Energy consumed by EX Special Attack: Raining Iron Petals (0–120)',
  })
  expect(section(view, slider)).toBe(m2)
  expect(slider.getAttribute('min')).toBe('0')
  expect(slider.getAttribute('max')).toBe('120')
  fireEvent.change(slider, { target: { value: 85 } })
  expect(update).toHaveBeenLastCalledWith(key, 'energy_consumed', key, null, 85)
})

// HakushinData c89ce79, character/1461.json, Talent 6
it('names all 3 laser beams on the Mindscape 6 damage row', () => {
  const view = seedSheet(6, 0)
  const title = view.getByText('DMG of all 3 laser beams (3 × 165% of ATK)')
  expect(section(view, title)).toBe('"Theory of the Heart"')
  expect(title.closest('li')).not.toBeNull()
})
