import { valueString } from '@genshin-optimizer/common/util'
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
import generated from '../../../dm-localization/assets/locales/en/char_Velina_gen.json'
import names from '../../../dm-localization/assets/locales/en/charNames_gen.json'
import english from '../../../localization/assets/locales/en/char_Velina.json'
import sheetLabels from '../../../localization/assets/locales/en/sheet.json'
import { joinCatalogRows, listingReadForRef } from '../catalogListing'
import { loadTeamSheets } from '../teamSheets'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'

beforeAll(async () => {
  await loadTeamSheets(['Velina', 'Roxy', 'Severian', 'Piper', 'Anby'], [])
  i18n.addResourceBundle('en', 'charNames_gen', names)
  i18n.addResourceBundle('en', 'char_Velina', english)
  i18n.addResourceBundle('en', 'char_Velina_gen', generated)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
})
afterAll(() => vi.unstubAllGlobals())

function renderSheet(mate: 'Roxy' | 'Severian' | 'Piper' | 'Anby') {
  const values: Record<string, number> = {}
  function build() {
    const members = ['Velina', mate] as const
    const selections = Object.entries(values).map(([condKey, condValue]) => ({
      sheet:
        condKey === 'windswept' ? ('anomaly' as const) : ('Velina' as const),
      src: 'Velina' as const,
      dst: null,
      condKey,
      condValue,
    }))
    const calc = zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((key) =>
        withMember(
          key,
          ...charTagMapNodeEntries({
            ...initialCharacterData(key),
            promotion: 5,
            core: 6,
            mindscape: 0,
          })
        )
      ),
      own.common.critMode.add('avg'),
      enemy.common.unstun_.add(1),
      ...selections.map(({ sheet, src, dst, condKey, condValue }) =>
        conditionalEntries(sheet, src, dst)(condKey, condValue)
      ),
    ])
    const member = calc.withTag({ src: 'Velina', dst: 'Velina' })
    const rows = joinCatalogRows(
      'Velina',
      member.listFormulas(own.listing.formulas)
    )
    const read = listingReadForRef(
      { sheet: 'Velina', name: 'windAbloomDmg', dim: 'derivedDmg' },
      rows
    )
    return {
      damage: read && member.compute(read).val,
      content: (
        <ThemeProvider theme={theme}>
          <CalcContext.Provider value={calc as Calculator}>
            <TagContext.Provider value={{ src: 'Velina', dst: 'Velina' }}>
              <SrcDstDisplayContext.Provider
                value={{ srcDisplay: { Velina: 'Velina' }, dstDisplay: {} }}
              >
                <ConditionalValuesContext.Provider value={selections}>
                  <SetConditionalContext.Provider value={update}>
                    <CharMechanicsGroupedDisplay charKey="Velina" />
                  </SetConditionalContext.Provider>
                </ConditionalValuesContext.Provider>
              </SrcDstDisplayContext.Provider>
            </TagContext.Provider>
          </CalcContext.Provider>
        </ThemeProvider>
      ),
    }
  }
  const update: SetConditionalFunc = (sheet, name, src, dst, value) => {
    expect([sheet, src, dst]).toEqual([
      name === 'windswept' ? 'anomaly' : 'Velina',
      'Velina',
      null,
    ])
    values[name] = value
    refresh()
  }
  let state = build()
  const view = render(state.content)
  function refresh(next = mate) {
    mate = next
    state = build()
    view.rerender(state.content)
  }
  function choose(label: string, name: string) {
    const select = view.getByRole('combobox', { name: label })
    const option = within(select).getByRole('option', {
      name,
    }) as HTMLOptionElement
    fireEvent.change(select, { target: { value: option.value } })
  }
  function check(mult: string, share: string) {
    function field(label: string, value: string) {
      expect(
        within(view.getByText(label).closest('li')!).getByText(value)
      ).toBeTruthy()
    }
    expect(state.damage).toBeGreaterThan(0)
    field('Wind Abloom DMG Multiplier', mult)
    field('Share of Windswept multiplier', share)
    field('Wind Abloom DMG', valueString(state.damage!))
    return state.damage
  }
  return { view, refresh, choose, check, damage: () => state.damage }
}

it('compares one Wind Abloom with Optimize and rechecks a retained Ultimate', () => {
  const { view, refresh, choose, check, damage } = renderSheet('Piper')
  expect(damage()).toBeUndefined()
  choose('Wind Abloom event', 'Condensed Cyclone dissipation')
  expect(view.getByText('Wind Abloom requires a Windswept enemy.')).toBeTruthy()
  expect(damage()).toBeUndefined()
  fireEvent.click(view.getByRole('button', { name: 'Enemy is Windswept' }))
  check('145%', '11.6%')
  choose('Wind Abloom event', 'Sweeping Cyclone dissipation')
  check('255%', '20.4%')
  choose('Wind Abloom event', 'Ultimate heavy attack')
  check('680%', '54.4%')
  refresh('Anby')
  expect(damage()).toBeUndefined()
  expect(view.queryByText('Wind Abloom DMG')).toBeNull()
  expect(
    view.getByText('Ultimate Abloom requires Tea Party Etiquette.')
  ).toBeTruthy()
  refresh('Piper')
  check('680%', '54.4%')
  choose('Wind Abloom event', 'Off')
  expect(damage()).toBeUndefined()
})

it('requires a separate Wind contributor and warns about mixed buildup', () => {
  const { view, choose, check, damage, refresh } = renderSheet('Roxy')
  choose('Wind Abloom event', 'Sweeping Cyclone dissipation')
  fireEvent.click(view.getByRole('button', { name: 'Enemy is Windswept' }))
  choose('Windswept owner', 'Roxy')
  expect(damage()).toBeUndefined()
  expect(
    view.getByText('Choose one Wind contributor. Mixed buildup is unsupported.')
  ).toBeTruthy()
  choose('Wind Abloom contributor', 'Roxy')
  const roxy = check('255%', '20.4%')
  choose('Wind Abloom contributor', 'Velina')
  expect(check('255%', '20.4%')).not.toBe(roxy)
  choose('Wind Abloom contributor', 'Roxy')
  refresh('Severian')
  expect(damage()).toBeUndefined()
  expect(
    view.getByText('Choose one Wind contributor. Mixed buildup is unsupported.')
  ).toBeTruthy()
  refresh('Roxy')
  expect(check('255%', '20.4%')).toBe(roxy)
  refresh('Piper')
  expect(
    view.queryByRole('combobox', { name: 'Wind Abloom contributor' })
  ).toBeNull()
  expect(
    within(view.getByText('Wind Abloom contributor').closest('li')!).getByText(
      'Velina'
    )
  ).toBeTruthy()
  check('255%', '20.4%')
})
