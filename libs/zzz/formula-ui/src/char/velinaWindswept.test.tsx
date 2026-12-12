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
import english from '../../../localization/assets/locales/en/char_Velina.json'
import sheetLabels from '../../../localization/assets/locales/en/sheet.json'
import { loadTeamSheets } from '../teamSheets'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'

beforeAll(async () => {
  await loadTeamSheets(['Velina', 'Roxy', 'Anby'], [])
  i18n.addResourceBundle('en', 'char_Velina', english)
  i18n.addResourceBundle('en', 'char_Velina_gen', generated)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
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

function sheet(mindscape: number, mate: 'Roxy' | 'Anby') {
  const key = 'Velina'
  const members = [key, mate] as const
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
    enemy.common.unstun_.add(1),
    enemy.common.res_.wind.add(0.3),
  ])
  const setConditional = vi.fn<SetConditionalFunc>()
  const content = (
    <ThemeProvider theme={theme}>
      <CalcContext.Provider value={calc as Calculator}>
        <TagContext.Provider value={{ src: key, dst: key }}>
          <SrcDstDisplayContext.Provider
            value={{ srcDisplay: { Velina: key }, dstDisplay: {} }}
          >
            <ConditionalValuesContext.Provider value={[]}>
              <SetConditionalContext.Provider value={setConditional}>
                <CharMechanicsGroupedDisplay charKey={key} />
              </SetConditionalContext.Provider>
            </ConditionalValuesContext.Provider>
          </SrcDstDisplayContext.Provider>
        </TagContext.Provider>
      </CalcContext.Provider>
    </ThemeProvider>
  )
  const view = calc.withTag({ src: key, dst: key })
  const windswept = view
    .listFormulas(own.listing.formulas)
    .find(({ tag }) => tag.name === 'anomalyDmgInst')!
  return { content, setConditional, damage: view.compute(windswept).val }
}

it('offers shared Windswept at M0 and keeps locked Mindscapes readable', () => {
  const { content, setConditional } = sheet(0, 'Roxy')
  const view = render(content)
  fireEvent.click(view.getByText('Orderly Elegance'))
  expect(view.container.textContent).toContain('When squad members deal')
  fireEvent.click(view.getByText('Saturation Project'))
  expect(view.container.textContent).toContain('are further increased by 15%')
  expect(view.queryByText('Squad Wind Anomaly DMG RES Ignore')).toBeNull()
  fireEvent.click(view.getByRole('button', { name: 'Enemy is Windswept' }))
  expect(setConditional).toHaveBeenLastCalledWith(
    'anomaly',
    'windswept',
    'Velina',
    null,
    1
  )
})

it('keeps the active bonuses in sync with Optimize when swapping teammates and Mindscapes', () => {
  const m0 = sheet(0, 'Roxy')
  const view = render(m0.content)
  function expectField(label: string, value: string) {
    const row = view.getByText(label).closest('li')!
    expect(within(row).queryByText(value), label).toBeTruthy()
  }
  const bonus = 'Velina’s Windswept DMG Bonus'
  const ignore = 'Squad Wind Anomaly DMG RES Ignore'
  expectField(bonus, '10%')
  const m1 = sheet(1, 'Roxy')
  view.rerender(m1.content)
  expectField(bonus, '10%')
  expectField(ignore, '20%')
  expect(m1.damage / m0.damage).toBeCloseTo(0.9 / 0.7, 6)

  const eligible = sheet(2, 'Roxy')
  const inactive = sheet(2, 'Anby')
  view.rerender(eligible.content)
  expectField(bonus, '25%')
  view.rerender(inactive.content)
  expectField(bonus, '0%')
  expectField(ignore, '20%')
  expect(eligible.damage / inactive.damage).toBeCloseTo(1.25, 6)
  view.rerender(m0.content)
  expectField(bonus, '10%')
  expect(view.queryByText(ignore)).toBeNull()
})
