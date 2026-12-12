import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import { SrcDstDisplayContext } from '@genshin-optimizer/game-opt/sheet-ui'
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
import generated from '../../../dm-localization/assets/locales/en/char_Velina_gen.json'
import english from '../../../localization/assets/locales/en/char_Velina.json'
import sheetLabels from '../../../localization/assets/locales/en/sheet.json'
import { loadTeamSheets } from '../teamSheets'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'

const key = 'Velina'
beforeAll(async () => {
  await loadTeamSheets([key], [])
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

afterAll(() => {
  vi.unstubAllGlobals()
})

// #141, Testing Decisions. At 2.87 only the DMG bonus has reached its cap.
it.each([
  [1.2, '0%', '0'],
  [2.87, '35%', '83.50'],
  [2.88, '35%', '84'],
] as const)(
  'shows both Breeze in Bloom fields at %f initial Energy Regen',
  (regen, dmg, mastery) => {
    const calc = zzzCalculatorWithEntries([
      ...teamData([key]),
      ...withMember(
        key,
        ...charTagMapNodeEntries(initialCharacterData(key)),
        ownBuff.initial.enerRegen.add(regen - 1.2)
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
              value={{ srcDisplay: { Velina: key }, dstDisplay: {} }}
            >
              <CharMechanicsGroupedDisplay charKey={key} />
            </SrcDstDisplayContext.Provider>
          </TagContext.Provider>
        </CalcContext.Provider>
      </ThemeProvider>
    )

    function expectField(label: string, value: string) {
      const row = view.getByText(label).closest('li')!
      expect(within(row).getByText(value)).toBeTruthy()
    }
    expectField('DMG Bonus from initial Energy Regen', dmg)
    expectField('Anomaly Mastery from initial Energy Regen', mastery)
  }
)
