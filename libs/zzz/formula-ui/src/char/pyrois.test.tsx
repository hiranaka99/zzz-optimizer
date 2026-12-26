import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { conditionalEntries } from '@genshin-optimizer/zzz/formula'
import { fireEvent, within } from '@testing-library/react'
import { beforeAll, expect, it, vi } from 'vitest'
import { renderSheet, setupSheets } from './sheetTestUtils'

const key = 'Pyrois'
setupSheets(key, 'Anby')
beforeAll(() => {
  // Include zero-value rows so a locked field cannot pass just because it has no effect.
  vi.stubEnv('NODE_ENV', 'development')
})

function pyroisSheet(mindscape: number) {
  const setConditional = vi.fn<SetConditionalFunc>()
  const setup = {
    mindscape,
    skillLevel: 1,
    squad: ['Anby' as const],
    // Keep the effects selected even below their unlock levels.
    conds: {
      mirage: 1,
      sunflare: 1,
      contamination: 1,
      sunsHaloShield: 1,
      radiantEdgeStacks: 1,
    },
    team: [conditionalEntries('enemy', key, null)('isStunned', 1)],
  }
  const view = renderSheet(key, setup, setConditional)
  function expectField(label: string | RegExp, value: string, unlock = 0) {
    if (mindscape < unlock) {
      expect(view.queryByText(label)).toBeNull()
      return
    }
    const row = view.getByText(label).closest('li')!
    expect(within(row).queryByText(value), String(label)).toBeTruthy()
  }
  function expectControl(
    name: string,
    condKey: string,
    unlock = 0,
    sheet = 'Pyrois'
  ) {
    if (mindscape < unlock) {
      expect(view.queryByRole('button', { name })).toBeNull()
      return
    }
    fireEvent.click(view.getByRole('button', { name }))
    expect(setConditional).toHaveBeenLastCalledWith(
      sheet,
      condKey,
      key,
      null,
      sheet === 'anomaly' ? 1 : 0
    )
  }
  return { view, expectField, expectControl }
}

it('shows Mirage, Sunflare, Totalize and Glorious Legion at M0', () => {
  const { expectControl, expectField } = pyroisSheet(0)
  expectControl('Mirage is active', 'mirage')
  expectField('Ultimate CRIT DMG against Stunned enemies', '40%')
  expectControl('Sunflare is active', 'sunflare')
  expectField('Energy Generation Rate', '15%')
  expectField('Not part of Energy Regen', '15%')
  expectField('DMG Bonus', '40%')
  expectField(/Totalize DMG Multiplier .*Eternal Imprisonment/, '2250%')
  expectField('Glorious Legion CRIT DMG', '40%')
})

it.each([0, 1, 2, 3, 4, 5, 6])(
  'shows only the three named Special Attacks at M%i',
  (mindscape) => {
    const { view } = pyroisSheet(mindscape)
    const headings = view
      .getAllByRole('heading')
      .map(({ textContent }) => textContent)
      .filter((text) => /special/i.test(text!))
    expect(headings).toEqual([
      'Special Attack', // the section's own title
      'Special Attack: Fading Rays',
      "EX Special Attack: Sun's Halo",
      'Special Attack: Assault Directive',
    ])
    expect(view.container.textContent).not.toMatch(/char_Pyrois_gen|special\./)
  }
)

it.each([0, 1, 3, 4, 5, 6])(
  'shows only unlocked controls and fields at M%i while keeping the descriptions',
  (mindscape) => {
    const { view, expectControl, expectField } = pyroisSheet(mindscape)
    const text = view.container.textContent
    expectControl('Enemy is affected by Contamination', 'contamination')
    expectField('Unbound Swordstorm heavy hit bonus from Core Passive', '900%')

    expect(text).toContain('Shadows of Twilight Past')
    expectField('CRIT Rate', '8%', 1)

    expect(text).toContain('Balefire Horizon')
    expectControl('Sun’s Halo shield is active', 'sunsHaloShield', 4)
    expectField('Sun’s Halo Perfect Block shield', '613.90', 4)
    expectField('Daze increase while shielded', '10%', 4)

    expect(text).toContain('Morning Star at Dawn')
    expect(view.queryByRole('slider')?.getAttribute('aria-valuenow')).toBe(
      mindscape === 6 ? '1' : undefined
    )
    expect(
      text.includes(
        'Radiant Edge stacks before the hit (+1 from Contamination, +3 from Unbound Swordstorm)'
      )
    ).toBe(mindscape === 6)
    expectControl('Enemy is Windswept', 'windswept', 6, 'anomaly')
    // The shared Contaminated attribute choice sits next to Windswept.
    expect(
      !!view.queryByRole('button', { name: 'Contaminated attribute: None' })
    ).toBe(mindscape === 6)
    if (mindscape === 6)
      expect(text!.indexOf('Enemy is Windswept')).toBeLessThan(
        text!.indexOf('Contaminated attribute: None')
      )
    expectField(/^Radiant Edge DMG Multiplier/, '510.0%', 6)
    expectField(/heavy hit bonus \(Contamination or Windswept\)/, '1000%', 6)
  }
)
