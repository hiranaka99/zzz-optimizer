import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import type { CondValue } from '@genshin-optimizer/game-opt/sheet-ui'
import {
  ConditionalValuesContext,
  SetConditionalContext,
  type SetConditionalFunc,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { Calculator as ZzzCalculator } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import type { ReactNode } from 'react'
import { afterAll, beforeAll, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Velina_gen.json'
import names from '../../../dm-localization/assets/locales/en/charNames_gen.json'
import english from '../../../localization/assets/locales/en/char_Velina.json'
import sheetLabels from '../../../localization/assets/locales/en/sheet.json'
import { loadTeamSheets } from '../teamSheets'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'

export function setupVelinaSheet(members: CharacterKey[]) {
  // These comparisons render the full sheet repeatedly across squad and
  // Mindscape changes. On shared CI workers one comparison can take 9s.
  vi.setConfig({ testTimeout: 20_000 })
  beforeAll(async () => {
    await loadTeamSheets(members, [])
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
  afterAll(() => {
    vi.unstubAllGlobals()
    vi.resetConfig()
  })
}

export function VelinaSheet({
  calc,
  values = [],
  update,
  children,
  main = 'Velina',
}: {
  calc: ZzzCalculator
  values?: CondValue[]
  update?: SetConditionalFunc
  children?: ReactNode
  main?: CharacterKey
}) {
  return (
    <ThemeProvider theme={theme}>
      <CalcContext.Provider value={calc as Calculator}>
        <TagContext.Provider value={{ src: main, dst: main }}>
          <SrcDstDisplayContext.Provider
            value={{
              srcDisplay: { [main]: main, Velina: 'Velina' },
              dstDisplay: {},
              showSrcPicker: false,
            }}
          >
            <SetConditionalContext.Provider value={update ?? vi.fn()}>
              <ConditionalValuesContext.Provider value={values}>
                {children ?? <CharMechanicsGroupedDisplay charKey="Velina" />}
              </ConditionalValuesContext.Provider>
            </SetConditionalContext.Provider>
          </SrcDstDisplayContext.Provider>
        </TagContext.Provider>
      </CalcContext.Provider>
    </ThemeProvider>
  )
}
