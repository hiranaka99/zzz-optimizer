import type { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import PageCharacter from '@genshin-optimizer/zzz/page-characters'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { render } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import { afterAll, beforeAll, vi } from 'vitest'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import page_characters from '../../../../libs/zzz/localization/assets/locales/en/page_characters.json'
import page_wengine from '../../../../libs/zzz/localization/assets/locales/en/page_wengine.json'
import sheet from '../../../../libs/zzz/localization/assets/locales/en/sheet.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'

const i18n = createInstance()
beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    interpolation: { escapeValue: false },
    resources: {
      en: { charNames_gen, page_characters, page_wengine, sheet, ui },
    },
  })
  for (const observer of ['ResizeObserver', 'IntersectionObserver'])
    vi.stubGlobal(
      observer,
      class {
        observe() {}
        disconnect() {}
      }
    )
})
afterAll(() => vi.unstubAllGlobals())

export function renderRoster(database: ZzzDatabase, compact = false) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes(compact ? 'max-width' : 'min-width'),
    addEventListener() {},
    removeEventListener() {},
  }))
  return render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <DatabaseContext.Provider
          value={{ database, databases: [database], setDatabase: () => {} }}
        >
          <MemoryRouter initialEntries={['/characters']}>
            <PageCharacter />
          </MemoryRouter>
        </DatabaseContext.Provider>
      </ThemeProvider>
    </I18nextProvider>
  )
}
