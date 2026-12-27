import type { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import PageCharacter from '@genshin-optimizer/zzz/page-characters'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeAll, onTestFinished, vi } from 'vitest'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import discNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/discNames_gen.json'
import wengineNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/wengineNames_gen.json'
import disc from '../../../../libs/zzz/localization/assets/locales/en/disc.json'
import page_characters from '../../../../libs/zzz/localization/assets/locales/en/page_characters.json'
import page_optimize from '../../../../libs/zzz/localization/assets/locales/en/page_optimize.json'
import page_wengine from '../../../../libs/zzz/localization/assets/locales/en/page_wengine.json'
import sheet from '../../../../libs/zzz/localization/assets/locales/en/sheet.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'

export const i18n = createInstance()
beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    interpolation: { escapeValue: false },
    resources: {
      en: {
        charNames_gen,
        discNames_gen,
        wengineNames_gen,
        disc,
        page_characters,
        page_optimize,
        page_wengine,
        sheet,
        ui,
      },
    },
  })
})

const importOptimize = () => import('@genshin-optimizer/zzz/page-optimize')

/** Loads the Optimize page, and with it most of the character editor, before
 * the file's first test. Loading it took up to 33 s next to the other suites with
 * nothing compiled yet, and busier runs were over twice as slow (#667). */
export function preloadOptimize() {
  beforeAll(async () => {
    await importOptimize()
  }, 120000)
}

/** Waits for the sheets of a newly shown agent. On a busy machine they can take
 * about as long as the default 1s wait of the `findBy` queries. */
export async function settleSheets() {
  await act(async () => {
    await vi.dynamicImportSettled()
  })
}

export async function renderOptimize(database: ZzzDatabase) {
  const { default: PageOptimize } = (await importOptimize()) as unknown as {
    default: React.ComponentType
  }
  const view = renderPage(database, <PageOptimize />, '/optimize')
  await settleSheets()
  return view
}

export function openPicker() {
  fireEvent.click(screen.getByRole('button', { name: 'Add Character' }))
  return screen.getByRole('textbox')
}

export function renderRoster(
  database: ZzzDatabase,
  {
    route = '/characters',
    width = 1440,
    translations = i18n,
    element = <PageCharacter />,
  } = {}
) {
  return renderPage(database, element, route, width, translations)
}

function renderPage(
  database: ZzzDatabase,
  element: React.ReactElement,
  route: string,
  width = 1440,
  translations = i18n
) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width')
      ? width <= Number(query.match(/[\d.]+/)?.[0])
      : width >= Number(query.match(/[\d.]+/)?.[0]),
    addEventListener() {},
    removeEventListener() {},
  }))
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  const router = createMemoryRouter([{ path: '*', element }], {
    initialEntries: [route],
  })
  const view = render(
    <I18nextProvider i18n={translations}>
      <ThemeProvider theme={theme}>
        <DatabaseContext.Provider
          value={{ database, databases: [database], setDatabase: () => {} }}
        >
          <RouterProvider router={router} />
        </DatabaseContext.Provider>
      </ThemeProvider>
    </I18nextProvider>
  )
  return { unmount: view.unmount, router }
}
