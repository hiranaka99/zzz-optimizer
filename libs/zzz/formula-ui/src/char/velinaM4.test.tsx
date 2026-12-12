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
import english from '../../../localization/assets/locales/en/char_Velina.json'
import sheetLabels from '../../../localization/assets/locales/en/sheet.json'
import { loadTeamSheets } from '../teamSheets'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'

beforeAll(async () => {
  await loadTeamSheets(['Velina'], [])
  i18n.addResourceBundle('en', 'char_Velina', english)
  i18n.addResourceBundle('en', 'char_Velina_gen', generated)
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

const key = 'Velina'
const now = 'EX Special Attack started within the last 40s'
const stored = 'ATK bonus was active during Velina’s Wind buildup'

function sheet(
  mindscape: number,
  selections: Record<string, number>,
  update: SetConditionalFunc
) {
  const values = Object.entries(selections).map(([condKey, condValue]) => ({
    sheet: key,
    src: key,
    dst: null,
    condKey,
    condValue,
  }))
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        promotion: 5,
        mindscape,
      })
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    ...values.map(({ condKey, condValue }) =>
      conditionalEntries(key, key, null)(condKey, condValue)
    ),
  ])
  const view = calc.withTag({ src: key, dst: key })
  const targets = view.listFormulas(own.listing.formulas)
  const damage = (name: string) =>
    view.compute(targets.find(({ tag }) => tag.name === name)!).val
  return {
    direct: damage('standardDmgInst'),
    wind: damage('anomalyDmgInst'),
    content: (
      <ThemeProvider theme={theme}>
        <CalcContext.Provider value={calc as Calculator}>
          <TagContext.Provider value={{ src: key, dst: key }}>
            <SrcDstDisplayContext.Provider
              value={{ srcDisplay: { Velina: key }, dstDisplay: {} }}
            >
              <ConditionalValuesContext.Provider value={values}>
                <SetConditionalContext.Provider value={update}>
                  <CharMechanicsGroupedDisplay charKey={key} />
                </SetConditionalContext.Provider>
              </ConditionalValuesContext.Provider>
            </SrcDstDisplayContext.Provider>
          </TagContext.Provider>
        </CalcContext.Provider>
      </ThemeProvider>
    ),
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
  function checkBonus(label: string, ratio: number) {
    const row = view.getByText(label).closest('li')!
    expect(ratio).toBeCloseTo(1.15, 6)
    expect(within(row).getByText('15%')).toBeTruthy()
  }

  const live = toggle(now)
  checkBonus('Current ATK bonus', live.direct / off.direct)
  expect(live.wind).toBe(off.wind)
  const both = toggle(stored)
  checkBonus('ATK bonus at Wind buildup', both.wind / off.wind)
  expect(both.direct).toBe(live.direct)
  for (const mindscape of [3, 2, 1, 0]) {
    show(mindscape)
    expect(view.container.textContent).toContain('Tea Party Tribunal')
    expect(view.container.textContent).toContain(
      'her ATK increases by 15% for 40s'
    )
    expect(view.queryByRole('button', { name: now })).toBeNull()
    expect(view.queryByRole('button', { name: stored })).toBeNull()
    expect(view.queryByText('Current ATK bonus')).toBeNull()
    expect(view.queryByText('ATK bonus at Wind buildup')).toBeNull()
  }
  for (const mindscape of [6, 5, 4]) {
    const restored = show(mindscape)
    checkBonus('Current ATK bonus', restored.direct / off.direct)
    checkBonus('ATK bonus at Wind buildup', restored.wind / off.wind)
  }
  const expired = toggle(now)
  expect(expired.direct).toBe(off.direct)
  expect(expired.wind).toBe(both.wind)
})
