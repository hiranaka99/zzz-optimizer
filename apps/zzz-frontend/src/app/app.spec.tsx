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
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { createInstance } from 'i18next'
import { type ComponentType, type ReactNode, Suspense } from 'react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import Header from './Header'

/**
 * Opens a new app, since each page is imported only once. `loadPage` returns a
 * page's component, or throws like the import of a file that isn't there.
 */
async function openApp(
  path: string,
  loadPage: (name: string) => () => ReactNode
) {
  vi.resetModules()
  for (const name of ['discs', 'wengines', 'settings'])
    vi.doMock(`@genshin-optimizer/zzz/page-${name}`, () => ({
      default: loadPage(name),
    }))
  const { default: App } = (await import('./App.js')) as unknown as {
    default: ComponentType
  }
  location.hash = `#/${path}`
  return render(<App />)
}

function openPage(path: string) {
  const links = within(screen.getByRole('banner')).getAllByRole('tab')
  fireEvent.click(links.find((l) => l.getAttribute('href') === `#/${path}`)!)
}

/** Uses the message's download button and reads the file it offers. */
async function downloadFrom(message: HTMLElement) {
  const createObjectURL = vi.fn((_: Blob) => 'blob:download')
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override createObjectURL = createObjectURL
      static override revokeObjectURL() {}
    }
  )
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(() => {})
  fireEvent.click(
    within(message).getByRole('button', { name: 'Download database' })
  )
  expect(click).toHaveBeenCalledOnce()
  const reader = new FileReader()
  const contents = new Promise<string>((resolve, reject) => {
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
  })
  reader.readAsText(createObjectURL.mock.calls[0][0])
  return {
    name: (click.mock.contexts[0] as HTMLAnchorElement).download,
    json: JSON.parse(await contents),
  }
}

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

  describe('when a page fails', () => {
    beforeEach(() => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      onTestFinished(() => {
        vi.restoreAllMocks()
        localStorage.clear()
        location.hash = ''
      })
    })

    it('keeps the header and footer around a message when the page cannot be loaded', async () => {
      vi.stubGlobal('fetch', () => Promise.reject(new Error('Offline')))
      localStorage.setItem('i18nextLng', 'de')
      await openApp('settings', () => {
        throw new TypeError('Failed to fetch dynamically imported module')
      })
      const message = await screen.findByRole('alert')
      expect(message.textContent).toContain('This page could not be loaded.')
      expect(
        within(message).getByRole('button', { name: 'Reload' })
      ).toBeTruthy()
      expect(
        within(message).getByRole('button', { name: 'Download database' })
      ).toBeTruthy()
      expect(screen.getByRole('banner').textContent).toContain(
        'Zenless Optimizer'
      )
      expect(screen.getByRole('contentinfo').textContent).toContain('HoYoverse')
    })

    it('reloads only when asked after a page throws while rendering', async () => {
      const reload = vi.fn()
      const address = location
      vi.stubGlobal(
        'location',
        new Proxy({} as Location, {
          get: (_, key) =>
            key === 'reload' ? reload : Reflect.get(address, key, address),
          set: (_, key, value) => Reflect.set(address, key, value, address),
        })
      )
      await openApp('discs', () => () => {
        throw new Error('Broken sheet')
      })
      const message = await screen.findByRole('alert')
      expect(message.textContent).toContain('An unexpected error occurred.')
      expect(screen.getByRole('banner')).toBeTruthy()
      expect(screen.getByRole('contentinfo')).toBeTruthy()
      expect(reload).not.toHaveBeenCalled()
      fireEvent.click(within(message).getByRole('button', { name: 'Reload' }))
      expect(reload).toHaveBeenCalledOnce()
    })

    it('opens another page after an error, and the failed page once it can load', async () => {
      let online = false
      await openApp('discs', (name) => {
        if (name === 'discs' && !online) throw new Error('Offline')
        return () => `The ${name} page`
      })
      await screen.findByRole('alert')
      openPage('wengines')
      expect(await screen.findByText('The wengines page')).toBeTruthy()
      expect(screen.queryByRole('alert')).toBeNull()

      online = true
      openPage('discs')
      expect(await screen.findByText('The discs page')).toBeTruthy()
    })

    it('clears the error when the active database changes', async () => {
      let broken = true
      await openApp('discs', () => () => {
        if (broken) throw new Error('Broken inventory')
        return 'Working page'
      })
      await screen.findByRole('alert')
      broken = false
      // Another tab swaps the slots.
      localStorage.setItem('zzz_dbIndex', '2')
      localStorage.setItem('zzz_dbMeta', '{"name":"Second slot"}')
      localStorage.setItem('zzz_databaseRevision', 'other')
      act(() => {
        window.dispatchEvent(
          new StorageEvent('storage', { key: 'zzz_databaseRevision' })
        )
      })
      expect(await screen.findByText('Working page')).toBeTruthy()
      expect(screen.queryByRole('alert')).toBeNull()
      expect(screen.getByRole('banner').textContent).toContain('Second slot')
    })

    it('downloads the active database even when Settings cannot be loaded', async () => {
      const db = new ZzzDatabase(1, new DBLocalStorage(localStorage))
      db.dbMeta.set({ name: 'My inventory' })
      db.wengines.new({
        key: 'BashfulDemon',
        level: 60,
        modification: 5,
        phase: 2,
        location: 'Anby',
        lock: true,
      })
      await openApp('settings', () => {
        throw new Error('Missing file')
      })
      const { name, json } = await downloadFrom(
        await screen.findByRole('alert')
      )
      expect(name).toMatch(/^My_inventory_.*\.json$/)
      const restored = new ZzzDatabase(2, createTestDBStorage())
      restored.importZOOD(json, false, false)
      expect(restored.wengines.values).toEqual(db.wengines.values)
      expect(restored.dbMeta.get().name).toBe('My inventory')
    })

    it('fills the window when the database cannot be opened, and downloads the stored entries of this app only', async () => {
      const entries = {
        zzz_db_ver: '999',
        zzz_dbIndex: '2',
        zzz_disc_0: '{"setKey":"FromTheFuture"}',
        zzz_extraDatabase_1: 'H4sIdamaged',
        zzzLiveImportEnabled: 'true',
        zzzLiveImportBackup_2: '{"name":"Before 🎵\ud800"}',
        i18nextLng: 'en',
      }
      for (const [key, value] of Object.entries({
        ...entries,
        dbMeta: '{"name":"Another optimizer"}',
        zzzz: 'Another site',
      }))
        localStorage.setItem(key, value)
      await openApp('discs', (name) => () => `The ${name} page`)
      const message = screen.getByRole('alert')
      expect(message.textContent).toContain('An unexpected error occurred.')
      expect(
        within(message).getByRole('button', { name: 'Reload' })
      ).toBeTruthy()
      expect(screen.queryByRole('banner')).toBeNull()
      const { name, json } = await downloadFrom(message)
      expect(name).toMatch(/\.json$/)
      expect(json).toEqual(entries)
    })

    it('downloads the active database after the header fails', async () => {
      const db = new ZzzDatabase(1, new DBLocalStorage(localStorage))
      db.dbMeta.set({ name: 'My inventory' })
      vi.doMock('./Header', () => ({
        default: () => {
          throw new Error('Broken header')
        },
      }))
      onTestFinished(() => {
        vi.doUnmock('./Header')
      })
      await openApp('discs', (name) => () => `The ${name} page`)
      const message = screen.getByRole('alert')
      expect(screen.queryByRole('contentinfo')).toBeNull()
      const { json } = await downloadFrom(message)
      expect(json).toEqual(db.exportZOOD())
    })

    it('downloads the stored entries when the active database cannot be exported', async () => {
      await openApp('discs', () => () => {
        throw new Error('Broken inventory')
      })
      const message = await screen.findByRole('alert')
      const { ZzzDatabase } = await import('@genshin-optimizer/zzz/db')
      vi.spyOn(ZzzDatabase.prototype, 'exportZOOD').mockImplementation(() => {
        throw new Error('Broken inventory')
      })
      const { json } = await downloadFrom(message)
      expect(json).toEqual({ ...localStorage })
      expect(json).toHaveProperty('zzz_dbMeta')
    })
  })
})
