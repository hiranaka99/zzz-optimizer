import { valueString } from '@genshin-optimizer/common/util'
import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  SetConditionalContext,
  type SetConditionalFunc,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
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
  await loadTeamSheets(
    ['Velina', 'Roxy', 'Piper', 'Miyabi', 'Ellen', 'Remielle'],
    []
  )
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

function renderSheet(members: CharacterKey[]) {
  const values: Record<string, number> = {}
  function build() {
    return zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((member) =>
        withMember(
          member,
          ...charTagMapNodeEntries({
            ...initialCharacterData(member),
            promotion: 5,
            mindscape: 0,
          })
        )
      ),
      own.common.critMode.add('avg'),
      enemy.common.def.add(953),
      enemy.common.stun_.add(1.5),
      enemy.common.unstun_.add(1),
      ...Object.entries(values).map(([name, value]) =>
        conditionalEntries('Velina', 'Velina', null)(name, value)
      ),
    ])
  }
  let calc = build()
  const setConditional: SetConditionalFunc = (sheet, name, src, dst, value) => {
    expect([sheet, src, dst]).toEqual(['Velina', 'Velina', null])
    values[name] = value
    calc = build()
    view.rerender(sheetView())
  }
  function sheetView() {
    return (
      <ThemeProvider theme={theme}>
        <CalcContext.Provider value={calc as Calculator}>
          <TagContext.Provider value={{ src: 'Velina', dst: 'Velina' }}>
            <SrcDstDisplayContext.Provider
              value={{ srcDisplay: { Velina: 'Velina' }, dstDisplay: {} }}
            >
              <SetConditionalContext.Provider value={setConditional}>
                <CharMechanicsGroupedDisplay charKey="Velina" />
              </SetConditionalContext.Provider>
            </SrcDstDisplayContext.Provider>
          </TagContext.Provider>
        </CalcContext.Provider>
      </ThemeProvider>
    )
  }
  const view = render(sheetView())
  function optimize(key: CharacterKey, name: string) {
    const member = calc.withTag({ src: key, dst: key })
    const rows = joinCatalogRows(key, member.listFormulas(own.listing.formulas))
    const read = listingReadForRef(
      { sheet: key, name, dim: 'anomalyDmg' },
      rows
    )
    return read && member.compute(read).val
  }
  function choose(label: string, name: string) {
    const select = view.getByRole('combobox', { name: label })
    const option = within(select).getByRole('option', {
      name,
    }) as HTMLOptionElement
    fireEvent.change(select, { target: { value: option.value } })
  }
  return { view, optimize, choose }
}

it('asks for an owner and shows the chosen reaction from Optimize', () => {
  const { view, optimize, choose } = renderSheet(['Velina', 'Piper', 'Roxy'])
  const hit = 'vortexDmgInst_physical'
  expect(view.getByText('Choose who inflicted Windswept.')).toBeTruthy()
  expect(optimize('Velina', hit)).toBeUndefined()
  choose('Windswept owner', 'Velina')
  expect(view.getByText('Piper')).toBeTruthy()
  expect(view.getByText('Physical')).toBeTruthy()
  const dmg = optimize('Velina', hit)!
  expect(dmg).toBeGreaterThan(0)
  expect(optimize('Piper', hit)).toBe(dmg)
  expect(view.getByText(valueString(dmg))).toBeTruthy()
  choose('Windswept owner', 'Roxy')
  expect(optimize('Velina', hit)).toBeUndefined()
  expect(optimize('Roxy', hit)).toBe(optimize('Piper', hit))
})

it('explains unavailable Vortex for mixed buildup and distinguishes Ice and Frost', () => {
  const { view, optimize, choose } = renderSheet(['Velina', 'Miyabi', 'Ellen'])
  const warning = 'Choose one contributor. Mixed buildup is unsupported.'
  expect(view.getByText(warning)).toBeTruthy()
  expect(optimize('Velina', 'vortexDmgInst_ice')).toBeUndefined()
  choose('Anomaly contributor', 'Miyabi')
  expect(view.getByText('Frost')).toBeTruthy()
  expect(
    view.getByText(valueString(optimize('Miyabi', 'vortexDmgInst_frost')!))
  ).toBeTruthy()
  choose('Anomaly contributor', 'Ellen')
  expect(view.getByText('Ice')).toBeTruthy()
  expect(
    view.getByText(valueString(optimize('Ellen', 'vortexDmgInst_ice')!))
  ).toBeTruthy()
  choose('Anomaly contributor', 'Choose an agent')
  expect(view.getByText(warning)).toBeTruthy()
  expect(optimize('Ellen', 'vortexDmgInst_ice')).toBeUndefined()
})

it('withholds Vortex and explains why Lumiflux cannot supply a consumed Anomaly', () => {
  const { view, optimize } = renderSheet(['Velina', 'Remielle'])
  expect(
    view.getByText(
      'Add a non-Wind Anomaly contributor. Lumiflux is unsupported.'
    )
  ).toBeTruthy()
  expect(
    view.queryByRole('combobox', { name: 'Anomaly contributor' })
  ).toBeNull()
  expect(optimize('Velina', 'vortexDmgInst_ether')).toBeUndefined()
})
