import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  SetConditionalContext,
  type SetConditionalFunc,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { fireEvent, render, within } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Pyrois_gen.json'
import english from '../../../localization/assets/locales/en/char_Pyrois.json'
import sheetLabels from '../../../localization/assets/locales/en/sheet.json'
import { loadTeamSheets } from '../teamSheets'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { incompleteCharSheets } from './incompleteSheets'

beforeAll(async () => {
  await loadTeamSheets(['Pyrois', 'Anby'], [])
  i18n.addResourceBundle('en', 'char_Pyrois', english)
  i18n.addResourceBundle('en', 'char_Pyrois_gen', generated)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
  // Include zero-value rows so a locked field cannot pass just because it has no effect.
  vi.stubEnv('NODE_ENV', 'development')
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
})

afterAll(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function renderSheet(mindscape: number) {
  const key = 'Pyrois'
  const members = [key, 'Anby'] as const
  // Keep the effects selected even below their unlock levels.
  const active = [
    'mirage',
    'sunflare',
    'contamination',
    'sunsHaloShield',
    'radiantEdgeStacks',
  ].map((condKey) => ({
    sheet: key,
    src: key,
    dst: null,
    condKey,
    condValue: 1,
  }))
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((member) =>
      withMember(
        member,
        ...charTagMapNodeEntries({
          ...initialCharacterData(member),
          promotion: 5,
          mindscape: member === key ? mindscape : 0,
        })
      )
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
    enemy.common.stun_.add(1.5),
    enemy.common.unstun_.add(1),
    conditionalEntries('enemy', key, null)('isStunned', 1),
    ...active.map(({ condKey, condValue }) =>
      conditionalEntries(key, key, null)(condKey, condValue)
    ),
  ])
  const setConditional = vi.fn<SetConditionalFunc>()
  const view = render(
    <ThemeProvider theme={theme}>
      <CalcContext.Provider value={calc as Calculator}>
        <TagContext.Provider value={{ src: key, dst: key }}>
          <SrcDstDisplayContext.Provider
            value={{ srcDisplay: { Pyrois: key }, dstDisplay: {} }}
          >
            <ConditionalValuesContext.Provider value={active}>
              <SetConditionalContext.Provider value={setConditional}>
                <CharMechanicsGroupedDisplay charKey={key} />
              </SetConditionalContext.Provider>
            </ConditionalValuesContext.Provider>
          </SrcDstDisplayContext.Provider>
        </TagContext.Provider>
      </CalcContext.Provider>
    </ThemeProvider>
  )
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

it('no longer flags Pyrois’s kit as incomplete', () => {
  expect(incompleteCharSheets.Pyrois).toBeUndefined()
  expect(english).not.toHaveProperty('incompleteSheet')
})

it('shows Mirage, Sunflare, Totalize and Glorious Legion at M0', () => {
  const { expectControl, expectField } = renderSheet(0)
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
    const { view } = renderSheet(mindscape)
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
    const { view, expectControl, expectField } = renderSheet(mindscape)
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
