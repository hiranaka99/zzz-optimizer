import {
  createTestDBStorage,
  DBLocalStorage,
} from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { Translate } from '@genshin-optimizer/zzz/i18n/translate'
import { theme } from '@genshin-optimizer/zzz/theme'
import { CharacterSingleSelectionModal } from '@genshin-optimizer/zzz/ui/character'
import { WengineSelectionModal } from '@genshin-optimizer/zzz/ui/wengine'
import { ThemeProvider } from '@mui/material'
import { act, render, screen, waitFor } from '@testing-library/react'
import { createInstance } from 'i18next'
import { Suspense } from 'react'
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

  it('connects once on a cold opt-in even when the first shell unmounts during loading', async () => {
    localStorage.setItem('zzzLiveImportEnabled', 'true')
    onTestFinished(() => localStorage.clear())
    vi.stubGlobal('origin', 'http://localhost:4200')
    const connections: string[] = []
    vi.stubGlobal(
      'WebSocket',
      class {
        constructor(url: string) {
          connections.push(url)
        }
        close() {}
      }
    )
    render(<App />).unmount()
    const active = render(<App />)
    await waitFor(() =>
      expect(connections).toEqual(['ws://127.0.0.1:23314/ws'])
    )
    active.unmount()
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

  it('loads inline tooltip text on keyboard focus without hiding the page', async () => {
    const requests: string[] = []
    let respond!: (response: Response) => void
    vi.stubGlobal('fetch', (url: string) => {
      requests.push(url)
      return new Promise<Response>((resolve) => (respond = resolve))
    })
    i18n.addResourceBundle('en', 'example', {
      skill: '<tooltip ns=tooltips_gen baseKey18=123>Example effect</tooltip>',
    })
    render(
      <Suspense fallback="Loading page">
        <Translate ns="example" key18="skill" />
      </Suspense>
    )
    const term = screen.getByText('Example effect')
    expect(requests).toEqual([])
    act(() => term.focus())
    expect(document.activeElement).toBe(term)
    await waitFor(() =>
      expect(requests).toEqual(['./assets/locales/en/tooltips_gen.json'])
    )
    expect(screen.queryByText('Loading page')).toBeNull()
    respond(Response.json({ 123: { name: 'Effect', desc: 'Effect details' } }))
    expect(await screen.findByText('Effect details')).toBeTruthy()
    expect(screen.getByRole('tooltip').textContent).toContain('Effect')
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
