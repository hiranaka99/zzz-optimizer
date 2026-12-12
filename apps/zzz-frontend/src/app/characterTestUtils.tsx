import type { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import PageCharacter from '@genshin-optimizer/zzz/page-characters'
import PageOptimize from '@genshin-optimizer/zzz/page-optimize'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { render } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import { beforeAll, onTestFinished, vi } from 'vitest'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import page_characters from '../../../../libs/zzz/localization/assets/locales/en/page_characters.json'
import page_optimize from '../../../../libs/zzz/localization/assets/locales/en/page_optimize.json'
import page_wengine from '../../../../libs/zzz/localization/assets/locales/en/page_wengine.json'
import sheet from '../../../../libs/zzz/localization/assets/locales/en/sheet.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'

const i18n = createInstance()
beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    interpolation: { escapeValue: false },
    resources: {
      en: {
        charNames_gen,
        page_characters,
        page_optimize,
        page_wengine,
        sheet,
        ui,
      },
    },
  })
})

export function renderRoster(database: ZzzDatabase, compact = false) {
  return renderPage(database, '/characters', compact ? 320 : 1440)
}

export function renderPage(
  database: ZzzDatabase,
  route = '/characters',
  width = 1440
) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width')
      ? width <= Number(query.match(/[\d.]+/)?.[0])
      : width >= Number(query.match(/[\d.]+/)?.[0]),
    addEventListener() {},
    removeEventListener() {},
  }))
  for (const observer of ['ResizeObserver', 'IntersectionObserver'])
    vi.stubGlobal(
      observer,
      class {
        observe() {}
        disconnect() {}
      }
    )
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  return render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <DatabaseContext.Provider
          value={{ database, databases: [database], setDatabase: () => {} }}
        >
          <MemoryRouter initialEntries={[route]}>
            {route === '/characters' ? <PageCharacter /> : <PageOptimize />}
          </MemoryRouter>
        </DatabaseContext.Provider>
      </ThemeProvider>
    </I18nextProvider>
  )
}
