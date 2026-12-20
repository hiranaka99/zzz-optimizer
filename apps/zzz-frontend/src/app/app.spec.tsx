import {
  createTestDBStorage,
  DBLocalStorage,
} from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { theme } from '@genshin-optimizer/zzz/theme'
import {
  CharacterSingleSelectionModal,
  WengineSelectionModal,
} from '@genshin-optimizer/zzz/ui'
import { ThemeProvider } from '@mui/material'
import { act, render, screen } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import Header from './Header'

describe('App', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    )
    onTestFinished(() => {
      vi.unstubAllGlobals()
    })
  })

  it.each(['agent', 'W-Engine'])(
    'reserves space and defers images in the %s picker',
    async (picker) => {
      const database = new ZzzDatabase(1, createTestDBStorage())
      const i18n = createInstance()
      await i18n.init({ lng: 'en', resources: { en: {} } })
      const props = { show: true, onHide: () => {}, onSelect: () => {} }
      const { baseElement } = render(
        <I18nextProvider i18n={i18n}>
          <ThemeProvider theme={theme}>
            <DatabaseContext.Provider
              value={{ database, databases: [database], setDatabase: () => {} }}
            >
              {picker === 'agent' ? (
                <CharacterSingleSelectionModal
                  {...props}
                  characterFilter={(key) => key === 'Anby'}
                />
              ) : (
                <WengineSelectionModal {...props} wengineTypeFilter="rupture" />
              )}
            </DatabaseContext.Provider>
          </ThemeProvider>
        </I18nextProvider>
      )
      const images = baseElement.querySelectorAll('img')
      expect(images.length).toBeGreaterThan(0)
      for (const image of images) {
        expect(image.getAttribute('loading')).toBe('lazy')
        expect(image.getAttribute('decoding')).toBe('async')
        const { width, height, aspectRatio } = getComputedStyle(image)
        expect(!!aspectRatio || (/\d/.test(width) && /\d/.test(height))).toBe(
          true
        )
      }
    }
  )

  it('reserves viewport space while the initial page loads', () => {
    const app = render(<App />)
    const placeholder = screen.getByRole('progressbar')
    const height = Number.parseFloat(getComputedStyle(placeholder).height)
    expect(height).toBeGreaterThan(window.innerHeight / 2)
    expect(height).toBeLessThan(window.innerHeight)
    app.unmount()
  })

  it('starts on an existing inventory without touching tab detection or running the backup codec', async () => {
    const db = new ZzzDatabase(1, new DBLocalStorage(localStorage))
    db.dbMeta.set({ name: 'Existing inventory' })
    await db.toExtraLocalDB()
    const writes = vi.spyOn(Storage.prototype, 'setItem')
    const removals = vi.spyOn(Storage.prototype, 'removeItem')
    const decode = vi.spyOn(window, 'atob')
    const encode = vi.spyOn(window, 'btoa')
    onTestFinished(() => {
      vi.restoreAllMocks()
      localStorage.clear()
    })
    const app = render(<App />)
    expect(screen.getByRole('banner').textContent).toContain(
      'Existing inventory'
    )
    app.unmount()
    expect(writes).not.toHaveBeenCalledWith(
      'zzz_newTabDetection',
      expect.anything()
    )
    expect(removals).not.toHaveBeenCalledWith('zzz_newTabDetection')
    expect(decode).not.toHaveBeenCalled()
    expect(encode).not.toHaveBeenCalled()
  })

  it('renders navigation and the footer before any translation response', () => {
    render(<App />)
    expect(screen.getByRole('banner').textContent).toContain(
      'Zenless Optimizer'
    )
    expect(screen.getByRole('contentinfo').textContent).toContain('HoYoverse')
  })

  it('updates the active database name in the header on rename and reset', async () => {
    const database = new ZzzDatabase(2, createTestDBStorage())
    const i18n = createInstance()
    await i18n.init({ lng: 'en', resources: { en: { ui: {}, header: {} } } })
    render(
      <I18nextProvider i18n={i18n}>
        <ThemeProvider theme={theme}>
          <DatabaseContext.Provider
            value={{ database, databases: [database], setDatabase: () => {} }}
          >
            <MemoryRouter initialEntries={['/settings']}>
              <Header anchor="header" />
            </MemoryRouter>
          </DatabaseContext.Provider>
        </ThemeProvider>
      </I18nextProvider>
    )
    const header = screen.getByRole('banner')
    expect(header.textContent).toContain('Database 2')
    act(() => {
      database.dbMeta.set({ name: 'Renamed' })
    })
    expect(header.textContent).toContain('Renamed')
    act(() => database.clear())
    expect(header.textContent).toContain('Database 2')
  })
})
