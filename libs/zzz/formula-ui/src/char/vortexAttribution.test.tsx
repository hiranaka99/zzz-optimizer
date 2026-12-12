import { valueString } from '@genshin-optimizer/common/util'
import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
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
import { formulaText } from '../formulaText'
import { loadTeamSheets } from '../teamSheets'
import { AnomalyTiming } from './AnomalyTiming'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'

beforeAll(async () => {
  await loadTeamSheets(
    ['Velina', 'Roxy', 'Piper', 'Miyabi', 'Ellen', 'Remielle', 'Soldier11'],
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

function renderSheet(members: CharacterKey[], mindscape = 0) {
  const values: Record<string, number> = {}
  const sheetFor = (name: string) =>
    name === 'anomTimePassed' ? 'anomaly' : 'Velina'
  function build() {
    return zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((member) =>
        withMember(
          member,
          ...charTagMapNodeEntries({
            ...initialCharacterData(member),
            promotion: 5,
            mindscape: member === 'Velina' ? mindscape : 0,
          })
        )
      ),
      own.common.critMode.add('avg'),
      enemy.common.def.add(953),
      enemy.common.stun_.add(1.5),
      enemy.common.unstun_.add(1),
      ...Object.entries(values).map(([name, value]) =>
        conditionalEntries(sheetFor(name), 'Velina', null)(name, value)
      ),
    ])
  }
  let calc = build()
  const setConditional: SetConditionalFunc = (sheet, name, src, dst, value) => {
    expect([sheet, src, dst]).toEqual([sheetFor(name), 'Velina', null])
    values[name] = value
    refresh(members)
  }
  function refresh(next: CharacterKey[]) {
    members = next
    calc = build()
    view.rerender(sheetView())
  }
  function sheetView() {
    const selections = Object.entries(values).map(([condKey, condValue]) => ({
      sheet: sheetFor(condKey),
      src: 'Velina',
      dst: null,
      condKey,
      condValue,
    }))
    return (
      <ThemeProvider theme={theme}>
        <CalcContext.Provider value={calc as Calculator}>
          <TagContext.Provider value={{ src: 'Velina', dst: 'Velina' }}>
            <SrcDstDisplayContext.Provider
              value={{ srcDisplay: { Velina: 'Velina' }, dstDisplay: {} }}
            >
              <SetConditionalContext.Provider value={setConditional}>
                <ConditionalValuesContext.Provider value={selections}>
                  <AnomalyTiming />
                  <CharMechanicsGroupedDisplay charKey="Velina" />
                </ConditionalValuesContext.Provider>
              </SetConditionalContext.Provider>
            </SrcDstDisplayContext.Provider>
          </TagContext.Provider>
        </CalcContext.Provider>
      </ThemeProvider>
    )
  }
  const view = render(sheetView())
  function target(
    key: CharacterKey,
    name: string,
    dim: 'anomalyDmg' | 'standardDmg' = 'anomalyDmg'
  ) {
    const member = calc.withTag({ src: key, dst: key })
    const rows = joinCatalogRows(key, member.listFormulas(own.listing.formulas))
    const read = listingReadForRef({ sheet: key, name, dim }, rows)
    return read && member.compute(read)
  }
  function optimize(...args: Parameters<typeof target>) {
    return target(...args)?.val
  }
  function choose(label: string, name: string) {
    const select = view.getByRole('combobox', { name: label })
    const option = within(select).getByRole('option', {
      name,
    }) as HTMLOptionElement
    fireEvent.change(select, { target: { value: option.value } })
  }
  return { view, optimize, choose, target, refresh }
}

// CNPRODWin3.4.0, #141 Testing Decisions. With five seconds of Burn left,
// spending two Windbite at Core F raises the multiplier from 1,400% to 1,550%.
it('retains the Vortex clock but withholds a replaced contributor on both listings', () => {
  const members: CharacterKey[] = ['Velina', 'Soldier11', 'Piper']
  const { view, optimize, choose, refresh } = renderSheet(members)
  choose('Anomaly contributor', 'Soldier 11')
  fireEvent.change(
    view.getByRole('slider', { name: 'Elapsed Anomaly time (s)' }),
    { target: { value: '5' } }
  )
  const hit = 'vortexDmgInst_fire'
  const ordinary = optimize('Velina', hit)!
  fireEvent.click(
    view.getByRole('button', { name: 'Velina spends 2 Windbite on Vortex' })
  )
  const spent = optimize('Soldier11', hit)!
  expect(spent / ordinary).toBeCloseTo(15.5 / 14, 8)
  expect(view.getByText(valueString(spent))).toBeTruthy()
  refresh(['Velina', 'Ellen', 'Piper'])
  expect(
    view.getByText('Choose one contributor. Mixed buildup is unsupported.')
  ).toBeTruthy()
  expect(optimize('Velina', hit)).toBeUndefined()
  expect(optimize('Ellen', 'vortexDmgInst_ice')).toBeUndefined()
  refresh(members)
  expect(optimize('Velina', hit)).toBe(spent)
})

it('shows the Cyclone and separate Vortex modifiers for the same hit as Optimize', () => {
  const { view, optimize, choose, target } = renderSheet(
    ['Velina', 'Piper', 'Roxy'],
    2
  )
  const hit = 'vortexDmgInst_physical'
  function field(label: string, value: string) {
    expect(
      within(view.getByText(label).closest('li')!).getByText(value)
    ).toBeTruthy()
  }
  choose('Windswept owner', 'Roxy')
  const roxy = optimize('Roxy', hit)!
  expect(roxy).toBeGreaterThan(0)
  choose('Windswept owner', 'Velina')
  const ordinary = optimize('Velina', hit)!
  field('Cyclone summoned by Vortex', 'Condensed Cyclone')
  field('Vortex DMG Multiplier from Windbite', '0%')
  field('Velina’s Vortex Anomaly DMG Bonus', '25%')
  field('Velina’s Vortex All-Attribute DMG RES Ignore', '20%')
  const toggle = () =>
    fireEvent.click(
      view.getByRole('button', { name: 'Velina spends 2 Windbite on Vortex' })
    )
  toggle()
  const spent = optimize('Velina', hit)!
  expect(spent / ordinary).toBeCloseTo(10.25 / 8.75, 8)
  expect(optimize('Piper', hit)).toBe(spent)
  field('Vortex DMG', valueString(spent))
  field('Vortex DMG Multiplier from Windbite', '150%')
  const breakdown = formulaText(target('Velina', hit)!)
  const rows = breakdown.deps.map(
    ({ formula }) => render(formula).container.textContent
  )
  expect(rows).toContainEqual(expect.stringContaining('Windbite 150%'))
  field('Cyclone summoned by Vortex', 'Sweeping Cyclone')
  choose('Windswept owner', 'Roxy')
  field('Vortex DMG Multiplier from Windbite', '0%')
  expect(optimize('Roxy', hit)).toBe(roxy)
  expect(optimize('Piper', hit)).toBe(roxy)
  choose('Windswept owner', 'Velina')
  toggle()
  field('Vortex DMG', valueString(ordinary))
})

// 3.4 in-game Eye of the Storm description, char_Velina_gen.json lines 92–96.
it('keeps Sweeping Cyclone available via Eye of the Storm without Windbite', () => {
  const { view, optimize } = renderSheet(['Velina', 'Piper'])
  const sweeping = () => optimize('Velina', 'SweepingCyclone_0', 'standardDmg')
  const ordinary = sweeping()
  expect(ordinary).toBeGreaterThan(0)
  expect(
    view.getByText(
      'Eye of the Storm also summons Sweeping Cyclone without spending Windbite.'
    )
  ).toBeTruthy()
  fireEvent.click(
    view.getByRole('button', { name: 'Velina spends 2 Windbite on Vortex' })
  )
  expect(sweeping()).toBe(ordinary)
})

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
