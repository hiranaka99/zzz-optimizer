import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  SetConditionalContext,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  enemy,
  own,
  ownBuff,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { render, within } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Norma_gen.json'
import english from '../../../localization/assets/locales/en/char_Norma.json'
import sheetLabels from '../../../localization/assets/locales/en/sheet.json'
import { loadTeamSheets } from '../teamSheets'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { incompleteCharSheets } from './incompleteSheets'

const key = 'Norma'

beforeAll(async () => {
  await loadTeamSheets([key], [])
  i18n.addResourceBundle('en', 'char_Norma', english)
  i18n.addResourceBundle('en', 'char_Norma_gen', generated)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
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
})

it('shows the Core Passive CRIT DMG, Daze and ATK fields', () => {
  const data = initialCharacterData(key)
  const entries = charTagMapNodeEntries({ ...data, promotion: 5, core: 6 })
  const probe = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(key, ...entries),
  ])
  const crit_ = probe
    .withTag({ src: key, dst: key })
    .compute(own.initial.crit_).val
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...entries,
      // Initial CRIT Rate 70%, and 500 Sheer Force from a squad buff
      ownBuff.initial.crit_.add(0.7 - crit_),
      ownBuff.combat.sheerForce.add(500)
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
    enemy.common.unstun_.add(1),
  ])
  const view = render(
    <ThemeProvider theme={theme}>
      <CalcContext.Provider value={calc as Calculator}>
        <TagContext.Provider value={{ src: key, dst: key }}>
          <SrcDstDisplayContext.Provider
            value={{ srcDisplay: { [key]: key }, dstDisplay: {} }}
          >
            <SetConditionalContext.Provider value={vi.fn()}>
              <ConditionalValuesContext.Provider value={[]}>
                <CharMechanicsGroupedDisplay charKey={key} />
              </ConditionalValuesContext.Provider>
            </SetConditionalContext.Provider>
          </SrcDstDisplayContext.Provider>
        </TagContext.Provider>
      </CalcContext.Provider>
    </ThemeProvider>
  )

  function expectField(label: string, value: string) {
    const row = view.getByText(label).closest('li')!
    expect(within(row).getByText(value)).toBeTruthy()
  }
  // (0.7 − 0.5) × 1.7 and × 0.8 at Core F; 500 × 1.25
  expectField('CRIT DMG from initial CRIT Rate', '34%')
  expectField(
    'EX Special Attack, Special Attack and Ultimate Daze from initial CRIT Rate',
    '16.0%'
  )
  expectField('ATK from Sheer Force', '625')
})

it('flags only the open turret DMG type and missile Daze questions', () => {
  const norma = incompleteCharSheets.Norma
  expect(norma?.issues).toEqual([254, 257])
  expect(norma?.note).toMatch(/turret/i)
  expect(norma?.note).toMatch(/missile/i)
  expect(norma?.note).not.toMatch(/not modelled yet/i)
})
