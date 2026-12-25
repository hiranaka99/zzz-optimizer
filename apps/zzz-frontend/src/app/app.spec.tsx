import {
  createTestDBStorage,
  DBLocalStorage,
} from '@genshin-optimizer/common/database'
import { ModalWrapper } from '@genshin-optimizer/common/ui'
import { importZOOD, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { Translate } from '@genshin-optimizer/zzz/i18n/translate'
import { theme } from '@genshin-optimizer/zzz/theme'
import {
  CharacterEditorDialog,
  CharacterSingleSelectionModal,
} from '@genshin-optimizer/zzz/ui/character'
import { WengineSelectionModal } from '@genshin-optimizer/zzz/ui/wengine'
import { Dialog, ThemeProvider } from '@mui/material'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { createInstance } from 'i18next'
import {
  type ComponentType,
  lazy,
  type ReactNode,
  StrictMode,
  Suspense,
  useState,
} from 'react'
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
  return render(<App />, { wrapper: StrictMode })
}

/** Leaves the app's document, as a reload does. */
function closeApp({ unmount }: { unmount: () => void }) {
  window.dispatchEvent(new Event('pagehide'))
  unmount()
}

/** How Chrome reports a script that a release has removed. */
const missingFile = () => {
  throw new TypeError(
    'Failed to fetch dynamically imported module: https://optimizer.example/assets/page-1a2b3c4d.js'
  )
}

/** A part that a page only loads once it renders. */
const missingPart = () =>
  lazy(async (): Promise<{ default: ComponentType }> => missingFile())

/** Counts the reloads that are requested, since jsdom can't do them. */
function stubReload() {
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
  return reload
}

/** Waits long enough for a failed load to have requested a reload. */
async function expectNoReload(reload: ReturnType<typeof vi.fn>, earlier = 0) {
  await act(() => new Promise((resolve) => setTimeout(resolve, 100)))
  expect(reload).toHaveBeenCalledTimes(earlier)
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

  it('starts on data of an older version and migrates it', async () => {
    localStorage.setItem('zzz_db_ver', '3')
    localStorage.setItem('zzz_dbMeta', '{"name":"Older inventory"}')
    localStorage.setItem(
      'zzz_team_Anby',
      JSON.stringify({
        teammates: [{ characterKey: 'Anby' }],
        frames: [{ tag: { q: 'atk', qt: 'final' } }],
      })
    )
    onTestFinished(() => localStorage.clear())
    const app = await openApp('discs', (name) => () => `The ${name} page`)
    await screen.findByText('The discs page')
    expect(screen.getByRole('banner').textContent).toContain('Older inventory')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(localStorage.getItem('zzz_db_ver')).toBe('6')
    expect(
      JSON.parse(localStorage.getItem('zzz_team_Anby')!).frames[0].ref
    ).toEqual({ sheet: 'stat', name: 'atk', dim: 'final' })
    closeApp(app)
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
    act(() => database.dbMeta.clear())
    expect(header.textContent).toContain('Database 2')
  })

  describe('when a page fails', () => {
    beforeEach(() => {
      // The apps of earlier tests still listen for their document to close.
      window.dispatchEvent(new Event('pagehide'))
      vi.spyOn(console, 'error').mockImplementation(() => {})
      onTestFinished(() => {
        vi.restoreAllMocks()
        localStorage.clear()
        sessionStorage.clear()
        location.hash = ''
      })
    })

    it('names a page in the browser tab while it loads and when it fails', async () => {
      const page = Promise.withResolvers<{ default: ComponentType }>()
      const Slow = lazy(() => page.promise)
      document.title = ''
      await openApp('discs', (name) => () => {
        if (name === 'discs') return <Slow />
        throw new Error('Broken page')
      })
      expect(screen.getByRole('progressbar')).toBeTruthy()
      expect(document.title).toBe('Discs - Zenless Optimizer')
      await act(async () => page.resolve({ default: () => 'The discs page' }))
      await screen.findByText('The discs page')
      openPage('settings')
      await screen.findByRole('alert')
      expect(document.title).toBe('Settings - Zenless Optimizer')
    })

    it('reloads once by itself, without a message, when the page cannot be loaded', async () => {
      const reload = stubReload()
      await openApp('discs', missingFile)
      await waitFor(() => expect(reload).toHaveBeenCalledOnce())
      expect(screen.queryByRole('alert')).toBeNull()
      expect(screen.getByRole('progressbar')).toBeTruthy()
      expect(screen.getByRole('banner')).toBeTruthy()
    })

    it('keeps the header and footer around a message when the reload did not help', async () => {
      vi.stubGlobal('fetch', () => Promise.reject(new Error('Offline')))
      localStorage.setItem('i18nextLng', 'de')
      const reload = stubReload()
      const app = await openApp('settings', missingFile)
      await waitFor(() => expect(reload).toHaveBeenCalledOnce())
      closeApp(app)

      await openApp('settings', missingFile)
      const message = await screen.findByRole('alert')
      expect(reload).toHaveBeenCalledOnce()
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

    it('reloads once when a part that the page needs keeps failing', async () => {
      const reload = stubReload()
      const loadPage = () => {
        const Part = missingPart()
        const OtherPart = missingPart()
        return () => (
          <>
            The page
            <Suspense fallback={null}>
              <Part />
            </Suspense>
            <Suspense fallback={null}>
              <OtherPart />
            </Suspense>
          </>
        )
      }
      const app = await openApp('discs', loadPage)
      await waitFor(() => expect(reload).toHaveBeenCalledOnce())
      expect(screen.queryByRole('alert')).toBeNull()
      closeApp(app)

      await openApp('discs', loadPage)
      const message = await screen.findByRole('alert')
      expect(message.textContent).toContain('This page could not be loaded.')
      expect(reload).toHaveBeenCalledOnce()
    })

    it('reloads once when a part that opens on a click keeps failing', async () => {
      const reload = stubReload()
      const loadPage = () => {
        const Part = missingPart()
        return () => {
          const [show, setShow] = useState(false)
          return (
            <>
              <button type="button" onClick={() => setShow(true)}>
                Open
              </button>
              <Suspense fallback={null}>{show && <Part />}</Suspense>
            </>
          )
        }
      }
      const app = await openApp('discs', loadPage)
      fireEvent.click(await screen.findByText('Open'))
      await waitFor(() => expect(reload).toHaveBeenCalledOnce())
      closeApp(app)

      await openApp('discs', loadPage)
      fireEvent.click(await screen.findByText('Open'))
      expect(await screen.findByRole('alert')).toBeTruthy()
      expect(reload).toHaveBeenCalledOnce()
    })

    it('can reload once again after a page has loaded', async () => {
      const reload = stubReload()
      const app = await openApp('discs', missingFile)
      await waitFor(() => expect(reload).toHaveBeenCalledOnce())
      closeApp(app)

      await openApp('discs', (name) =>
        name === 'discs' ? () => 'The discs page' : missingFile()
      )
      await screen.findByText('The discs page')
      openPage('wengines')
      await waitFor(() => expect(reload).toHaveBeenCalledTimes(2))
      expect(screen.queryByRole('alert')).toBeNull()
    })

    it('can reload once again after a page has loaded and then thrown', async () => {
      const reload = stubReload()
      const app = await openApp('discs', missingFile)
      await waitFor(() => expect(reload).toHaveBeenCalledOnce())
      closeApp(app)

      await openApp('discs', (name) =>
        name === 'discs'
          ? () => {
              const [broken, setBroken] = useState(false)
              if (broken) throw new Error('Broken page')
              return (
                <button type="button" onClick={() => setBroken(true)}>
                  Break
                </button>
              )
            }
          : missingFile()
      )
      fireEvent.click(await screen.findByText('Break'))
      await screen.findByRole('alert')
      openPage('wengines')
      await waitFor(() => expect(reload).toHaveBeenCalledTimes(2))
    })

    it('can reload once again after the player closed a page that had loaded', async () => {
      const reload = stubReload()
      const app = await openApp('discs', missingFile)
      await waitFor(() => expect(reload).toHaveBeenCalledOnce())
      closeApp(app)
      const fixed = await openApp('discs', () => () => 'The discs page')
      await screen.findByText('The discs page')
      closeApp(fixed)

      await openApp('discs', missingFile)
      await waitFor(() => expect(reload).toHaveBeenCalledTimes(2))
    })

    it('does not reload again for another page that fails right after the first', async () => {
      const reload = stubReload()
      const app = await openApp('discs', missingFile)
      await waitFor(() => expect(reload).toHaveBeenCalledOnce())
      closeApp(app)
      const loadPage = vi.fn(missingFile)
      await openApp('discs', loadPage)
      await screen.findByRole('alert')
      openPage('wengines')
      await waitFor(() => expect(loadPage).toHaveBeenLastCalledWith('wengines'))
      expect(await screen.findByRole('alert')).toBeTruthy()
      await expectNoReload(reload, 1)
    })

    it('shares the one-reload guard between a missing worker and a missing page', async () => {
      const reload = stubReload()
      const app = await openApp('discs', () => () => 'The discs page')
      await screen.findByText('The discs page')
      const { assetMissing } = await import('./reload.js')
      expect(assetMissing()).toBe(true)
      expect(reload).toHaveBeenCalledOnce()
      // Reloading fires pagehide; the worker reload attempt must still be remembered.
      closeApp(app)

      await openApp('discs', missingFile)
      expect(await screen.findByRole('alert')).toBeTruthy()
      await expectNoReload(reload, 1)
    })

    it('shows the message without reloading while offline', async () => {
      const reload = stubReload()
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      const app = await openApp('discs', missingFile)
      expect(await screen.findByRole('alert')).toBeTruthy()
      await expectNoReload(reload)
      closeApp(app)

      // The connection is back, so this one hasn't been tried yet.
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
      await openApp('discs', missingFile)
      await waitFor(() => expect(reload).toHaveBeenCalledOnce())
    })

    it.each<[string, (props: { children: ReactNode }) => ReactNode]>([
      ['MUI dialog', ({ children }) => <Dialog open>{children}</Dialog>],
      [
        'bare MUI modal',
        ({ children }) => (
          <ModalWrapper open>
            <div>{children}</div>
          </ModalWrapper>
        ),
      ],
      ['native dialog', ({ children }) => <dialog open>{children}</dialog>],
    ])(
      'shows the message without reloading while a %s is open',
      async (_, Editor) => {
        const reload = stubReload()
        await openApp('discs', () => {
          const Part = missingPart()
          return () => {
            const [show, setShow] = useState(false)
            return (
              <Editor>
                <button type="button" onClick={() => setShow(true)}>
                  Open
                </button>
                <Suspense fallback={null}>{show && <Part />}</Suspense>
              </Editor>
            )
          }
        })
        fireEvent.click(await screen.findByText('Open'))
        expect(await screen.findByRole('alert')).toBeTruthy()
        await expectNoReload(reload)
      }
    )

    it('reloads when the open dialog is only waiting for the missing part', async () => {
      vi.stubGlobal('fetch', async () => Response.json({}))
      const reload = stubReload()
      await openApp('discs', () => {
        const Part = missingPart()
        return () => (
          <CharacterEditorDialog characterKey="Anby" onClose={() => {}}>
            <Part />
          </CharacterEditorDialog>
        )
      })
      await waitFor(() => expect(reload).toHaveBeenCalledOnce())
      expect(screen.queryByRole('alert')).toBeNull()
    })

    it('reloads when the player leaves an open dialog for a page that is missing', async () => {
      const reload = stubReload()
      await openApp('discs', (name) =>
        name === 'discs'
          ? () => (
              <Dialog open>
                <input aria-label="Level" />
              </Dialog>
            )
          : missingFile()
      )
      await screen.findByLabelText('Level')
      // The browser's Back button, since the dialog covers the header.
      act(() => {
        location.hash = '#/wengines'
        window.dispatchEvent(new PopStateEvent('popstate'))
      })
      await waitFor(() => expect(reload).toHaveBeenCalledOnce())
      expect(screen.queryByRole('alert')).toBeNull()
    })

    it("reloads while the phone's menu closes behind a tapped page", async () => {
      const reload = stubReload()
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query.includes('max-width'),
        addEventListener() {},
        removeEventListener() {},
      }))
      await openApp('discs', (name) =>
        name === 'discs' ? () => 'The discs page' : missingFile()
      )
      await screen.findByText('The discs page')
      fireEvent.click(screen.getByLabelText('open drawer'))
      const menu = await screen.findByRole('dialog')
      fireEvent.click(within(menu).getByText('W-Engines'))
      await waitFor(() => expect(reload).toHaveBeenCalledOnce())
      expect(screen.queryByRole('alert')).toBeNull()
    })

    it('shows the message when a loaded editor goes back to loading', async () => {
      vi.stubGlobal('fetch', async () => Response.json({}))
      const reload = stubReload()
      await openApp('discs', () => {
        const Part = missingPart()
        return () => {
          const [show, setShow] = useState(false)
          return (
            <CharacterEditorDialog characterKey="Anby" onClose={() => {}}>
              <input aria-label="Level" onChange={() => setShow(true)} />
              {show && <Part />}
            </CharacterEditorDialog>
          )
        }
      })
      fireEvent.change(await screen.findByLabelText('Level'), {
        target: { value: '60' },
      })
      expect(await screen.findByRole('alert')).toBeTruthy()
      await expectNoReload(reload)
    })

    it.each<[string, ('getItem' | 'setItem')[]]>([
      ['blocked', ['getItem', 'setItem']],
      ['full', ['setItem']],
    ])(
      'shows the message without reloading while the tab storage is %s',
      async (_, methods) => {
        const reload = stubReload()
        for (const method of methods) {
          const original: (...args: string[]) => unknown =
            Storage.prototype[method]
          vi.spyOn(Storage.prototype, method).mockImplementation(function (
            this: Storage,
            ...args: string[]
          ) {
            // i18next reads its own entry while the app starts.
            if (this === sessionStorage && args[0] !== 'i18nextLng')
              throw new Error('No storage')
            return original.apply(this, args) as string
          })
        }
        await openApp('discs', missingFile)
        expect(await screen.findByRole('alert')).toBeTruthy()
        await expectNoReload(reload)
      }
    )

    it('shows the message if the requested reload never happens', async () => {
      const reload = stubReload()
      await openApp('discs', missingFile)
      vi.useFakeTimers()
      onTestFinished(() => {
        vi.useRealTimers()
      })
      await act(() => vi.advanceTimersByTimeAsync(5_000))
      expect(reload).toHaveBeenCalledOnce()
      expect(screen.queryByRole('alert')).toBeNull()
      await act(() => vi.advanceTimersByTimeAsync(10_000))
      expect(screen.getByRole('alert')).toBeTruthy()
      expect(reload).toHaveBeenCalledOnce()
    })

    it.each([
      ['its code throws', 'Cannot read properties of undefined'],
      ['its data is missing', 'Failed to fetch'],
    ])(
      'shows the message without reloading when a page loads but %s',
      async (_, error) => {
        const reload = stubReload()
        await openApp('discs', () => {
          throw new TypeError(error)
        })
        const message = await screen.findByRole('alert')
        expect(message.textContent).toContain('An unexpected error occurred.')
        await expectNoReload(reload)
      }
    )

    it('requests no reload and shows no message when the pages load', async () => {
      const reload = stubReload()
      await openApp('discs', (name) => () => `The ${name} page`)
      await screen.findByText('The discs page')
      openPage('wengines')
      await screen.findByText('The wengines page')
      await expectNoReload(reload)
      expect(screen.queryByRole('alert')).toBeNull()
    })

    it('reloads only when asked after a page throws while rendering', async () => {
      const reload = stubReload()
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
      db.chars.getOrCreate('Anby')
      db.discs.new({
        setKey: 'WoodpeckerElectro',
        slotKey: '1',
        rarity: 'S',
        level: 15,
        mainStatKey: 'hp',
        substats: [{ key: 'crit_', upgrades: 2 }],
        location: 'Anby',
        lock: true,
        trash: false,
      })
      await openApp('settings', () => {
        throw new Error('Missing file')
      })
      const { name, json } = await downloadFrom(
        await screen.findByRole('alert')
      )
      expect(name).toMatch(/^My_inventory_.*\.json$/)
      const restored = new ZzzDatabase(2, createTestDBStorage())
      importZOOD(restored, json, false, false)
      expect(restored.wengines.values).toEqual(db.wengines.values)
      expect(restored.discs.values).toHaveLength(1)
      expect(restored.discs.values).toEqual(db.discs.values)
      expect(restored.chars.get('Anby')).toEqual(db.chars.get('Anby'))
      expect(restored.dbMeta.get().name).toBe('My inventory')
    })

    it('fills the window when the database cannot be opened, and downloads the stored entries of this app only', async () => {
      const entries = {
        zzz_db_ver: '1',
        zzz_dbIndex: '2',
        // Damaged, so the migration to this version fails.
        zzz_disc_0: 'null',
        zzz_extraDatabase_1: 'H4sIdamaged',
        zzzLiveImportEnabled: 'true',
        zzzLiveImportBackup_2: '{"name":"Before 🎵\ud800"}',
        i18nextLng: 'en',
      }
      for (const [key, value] of Object.entries({
        ...entries,
        dbMeta: '{"name":"Another optimizer"}',
        zzzz: 'Another site',
        // Belongs to the device, not to the player's data.
        zzzRecentEnemies: '[{"monsterId":30042,"variantId":31351}]',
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

    it('fills the window when the browser blocks the storage', async () => {
      const { getItem } = Storage.prototype
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (
        this: Storage,
        key
      ) {
        // i18next has already found the storage usable in an earlier test.
        if (key === 'i18nextLng') return getItem.call(this, key)
        throw new DOMException('Access is denied', 'SecurityError')
      })
      await openApp('discs', (name) => () => `The ${name} page`)
      expect(screen.getByRole('alert').textContent).toContain(
        'An unexpected error occurred.'
      )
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

  describe('when a newer version of the app saved the data', () => {
    const newer = {
      zzz_db_ver: '10',
      zzz_dbIndex: '2',
      zzz_databaseRevision: 'other',
      // Not JSON to this version, which removes such an entry when it reads it.
      zzz_disc_0: 'v10:FromTheFuture',
      zzz_dbMeta: '{"name":"Newer inventory","format":10}',
      zzz_extraDatabase_1: 'H4sIfuture',
      zzz_extraDatabase_2: '{"zzz_db_ver":"10"}',
      zzz_backupPending_2: '1',
      zzz_slotDisplay_1: 'v10:display',
      zzz_slotAccount_2: 'v10:account',
      zzz_futureFeature: 'Before 🎵\ud800',
      zzzLiveImportEnabled: 'true',
      zzzLiveImportBackup_2: '{"name":"Before sync"}',
      // A language that this version doesn't have.
      i18nextLng: 'pl',
    }
    const connections: string[] = []
    beforeEach(() => {
      // The apps of earlier tests still listen for their document to close.
      window.dispatchEvent(new Event('pagehide'))
      localStorage.clear()
      for (const [key, value] of Object.entries(newer))
        localStorage.setItem(key, value)
      connections.length = 0
      vi.stubGlobal('origin', 'http://localhost:4200')
      vi.stubGlobal(
        'WebSocket',
        class {
          constructor(url: string) {
            connections.push(url)
          }
          close() {}
        }
      )
      onTestFinished(() => {
        vi.restoreAllMocks()
        localStorage.clear()
        location.hash = ''
      })
    })
    const open = () => openApp('discs', (name) => () => `The ${name} page`)

    it('explains it in one message with a reload, without an error', async () => {
      const errors = vi.spyOn(console, 'error')
      const reload = stubReload()
      await open()
      const message = screen.getByRole('alert')
      expect(message.textContent).toContain(
        'Your data was saved by a newer version of Zenless Optimizer, which this version can’t open. Your data is unchanged. Reload to get the new version.'
      )
      const buttons = within(message).getAllByRole('button')
      expect(buttons.map((button) => button.textContent)).toEqual([
        'Reload',
        'Download database',
      ])
      expect(screen.queryByRole('banner')).toBeNull()
      expect(errors).not.toHaveBeenCalled()
      expect(reload).not.toHaveBeenCalled()
      fireEvent.click(buttons[0])
      expect(reload).toHaveBeenCalledOnce()
    })

    it('writes nothing and leaves Live Import closed, also when the tab is hidden or closed', async () => {
      const app = await open()
      const visibility = vi.spyOn(document, 'visibilityState', 'get')
      for (const state of ['hidden', 'visible'] as const) {
        visibility.mockReturnValue(state)
        document.dispatchEvent(new Event('visibilitychange'))
      }
      // Long enough for the pages and the Live Import client to load.
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)))
      expect(screen.getAllByRole('alert')).toHaveLength(1)
      closeApp(app)
      expect({ ...localStorage }).toEqual(newer)
      expect(connections).toEqual([])
    })

    it('downloads every stored entry of all slots unchanged', async () => {
      await open()
      const { json } = await downloadFrom(screen.getByRole('alert'))
      expect(json).toEqual(newer)
    })
  })

  describe('when a newer version of the app saves in another tab', () => {
    beforeEach(() => {
      window.dispatchEvent(new Event('pagehide'))
      onTestFinished(() => {
        vi.restoreAllMocks()
        localStorage.clear()
        location.hash = ''
      })
    })

    const text =
      'Zenless Optimizer was updated in another tab. Changes in this tab are no longer saved.'
    function expectMessage() {
      const message = screen.getByRole('alert')
      expect(message.textContent).toContain(text)
      const buttons = within(message).getAllByRole('button')
      expect(buttons.map((button) => button.textContent)).toEqual(['Reload'])
      return { message, reload: buttons[0] }
    }
    const hearOfUpdate = () =>
      act(async () => {
        localStorage.setItem('zzz_db_ver', '10')
        window.dispatchEvent(new StorageEvent('storage', { key: 'zzz_db_ver' }))
      })

    it('offers a reload on every page', async () => {
      const reload = stubReload()
      await openApp('discs', (name) => () => `The ${name} page`)
      await screen.findByText('The discs page')
      expect(screen.queryByRole('alert')).toBeNull()
      await hearOfUpdate()
      expectMessage()
      for (const name of ['wengines', 'settings', 'discs']) {
        openPage(name)
        await screen.findByText(`The ${name} page`)
        expectMessage()
      }
      expect(reload).not.toHaveBeenCalled()
      fireEvent.click(expectMessage().reload)
      expect(reload).toHaveBeenCalledOnce()
    })

    // Load the page and its lazy parts before looking for anything, so that a
    // slow import can't pass for a blank page.
    const slow = { timeout: 5000 }
    const settleImports = () => act(() => vi.dynamicImportSettled())
    const openOptimize = async () => {
      await import('@genshin-optimizer/zzz/page-optimize')
      act(() => {
        location.hash = '#/optimize/Anby'
      })
      const tab = { name: 'Optimize & Builds' }
      await settleImports()
      fireEvent.click(await screen.findByRole('tab', tab, slow))
      await settleImports()
      await screen.findByRole('button', { name: 'Disc filters' }, slow)
    }
    // Picking an Agent would add them to the roster of this tab only.
    const openChoice = async () => {
      await import('@genshin-optimizer/zzz/page-optimize')
      openPage('optimize')
      await settleImports()
      const dialog = await screen.findByRole('dialog', {}, slow)
      const agent = { name: 'Anby' }
      fireEvent.click(await within(dialog).findByRole('heading', agent, slow))
      const add = { name: 'Add Anby' }
      const button = await screen.findByRole<HTMLButtonElement>(
        'button',
        add,
        slow
      )
      expect(button.disabled).toBe(true)
    }
    const openEditor = async () => {
      await import('@genshin-optimizer/zzz/formula-ui/roster-editor')
      act(() => {
        location.hash = '#/characters/Anby'
      })
      await settleImports()
      const dialog = await screen.findByRole('dialog', {}, slow)
      await within(dialog).findByText('Done', {}, slow)
    }
    const target = { sheet: 'stat', name: 'atk', dim: 'final' } as const
    it.each<[string, () => Promise<void>, (db: ZzzDatabase) => unknown]>([
      [
        'Optimize for a saved target',
        openOptimize,
        (db) => {
          db.chars.getOrCreate('Anby')
          db.teams.getOrCreate('Anby')
          db.teams.setTargetHit('Anby', target)
          const id = db.optConfigs.new({})
          db.teams.setTeammateOptConfigId('Anby', 'Anby', id)
        },
      ],
      [
        'Optimize for an Agent without filters',
        openOptimize,
        (db) => {
          db.chars.getOrCreate('Anby')
          db.teams.getOrCreate('Anby')
        },
      ],
      [
        'Optimize for an Agent without a squad',
        openOptimize,
        (db) => db.chars.getOrCreate('Anby'),
      ],
      ['the Agent choice of Optimize without any Agent', openChoice, () => {}],
      [
        'the editor for an Agent with a saved target',
        openEditor,
        (db) => {
          db.chars.getOrCreate('Anby')
          db.teams.getOrCreate('Anby')
          db.teams.setTargetHit('Anby', target)
        },
      ],
      [
        'the editor for an Agent without a squad',
        openEditor,
        (db) => db.chars.getOrCreate('Anby'),
      ],
    ])(
      'still opens %s, and saves nothing',
      {
        timeout: 60000,
      },
      async (_, open, setup) => {
        // Missing translations would hide the page for as long as they are retried.
        vi.stubGlobal('fetch', async () => Response.json({}))
        setup(new ZzzDatabase(1, new DBLocalStorage(localStorage)))
        const app = await openApp('discs', (name) => () => `The ${name} page`)
        await screen.findByText('The discs page')
        await hearOfUpdate()
        const before = { ...localStorage }
        await open()
        expectMessage()
        closeApp(app)
        expect({ ...localStorage }).toEqual(before)
      }
    )

    it.each(['before', 'after'])(
      'stays above a dialog that opened %s the update',
      async (when) => {
        const reload = stubReload()
        await openApp('discs', () => () => {
          const [open, setOpen] = useState(when === 'before')
          return (
            <>
              <button type="button" onClick={() => setOpen(true)}>
                Edit
              </button>
              <Dialog open={open}>
                <input aria-label="Level" />
              </Dialog>
            </>
          )
        })
        if (when === 'before') await screen.findByLabelText('Level')
        await hearOfUpdate()
        if (when === 'after') fireEvent.click(await screen.findByText('Edit'))
        const dialog = (await screen.findByLabelText('Level')).closest(
          '.MuiModal-root'
        )!
        // Found by role, so the dialog doesn't hide it from screen readers.
        await waitFor(expectMessage)
        const { message, reload: button } = expectMessage()
        const layer = document.querySelector('body > :has([role="alert"])')!
        expect(layer.contains(message)).toBe(true)
        expect(+getComputedStyle(layer).zIndex).toBeGreaterThan(
          +getComputedStyle(dialog).zIndex
        )
        fireEvent.click(button)
        expect(reload).toHaveBeenCalledOnce()
      }
    )

    it('stays when the page or the frame around it fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      let fail = false
      vi.doMock('./Footer', () => ({
        default: () => {
          if (fail) throw new Error('Broken footer')
          return null
        },
      }))
      onTestFinished(() => {
        vi.doUnmock('./Footer')
      })
      await openApp('discs', (name) => () => `The ${name} page`)
      await screen.findByText('The discs page')
      await hearOfUpdate()
      fail = true
      openPage('wengines')
      await waitFor(() => expect(screen.queryByRole('banner')).toBeNull())
      expect(
        screen.getAllByRole('alert').map((alert) => alert.textContent)
      ).toContainEqual(expect.stringContaining(text))
    })
  })

  describe('when storage holds gear or Agents this version does not know', () => {
    const rawDisc = JSON.stringify({
      setKey: 'FutureSet',
      rarity: 'S',
      level: 15,
      slotKey: '4',
      mainStatKey: 'hp_',
      substats: [{ key: 'crit_', upgrades: 2 }],
      location: '',
      lock: false,
      trash: false,
    })
    const rawWengine = JSON.stringify({
      key: 'FutureWengine',
      level: 60,
      phase: 1,
      modification: 5,
      location: '',
      lock: false,
    })
    const rawChar = JSON.stringify({
      key: 'FutureAgent',
      level: 60,
      promotion: 5,
      mindscape: 0,
      core: 6,
      dodge: 12,
      basic: 12,
      chain: 12,
      special: 12,
      assist: 12,
      potential: 0,
    })

    beforeEach(() => {
      window.dispatchEvent(new Event('pagehide'))
      localStorage.clear()
      onTestFinished(() => {
        vi.restoreAllMocks()
        localStorage.clear()
        location.hash = ''
      })
    })

    it('shows a warning with the skipped counts and a reload button, and keeps storage untouched', async () => {
      const reload = stubReload()
      localStorage.setItem('zzz_disc_0', rawDisc)
      localStorage.setItem('zzz_disc_1', rawDisc)
      localStorage.setItem('zzz_wengine_0', rawWengine)
      localStorage.setItem('zzz_character_FutureAgent', rawChar)

      const app = await openApp('discs', (name) => () => `The ${name} page`)
      await screen.findByText('The discs page')

      const alert = screen.getByRole('alert')
      expect(alert.textContent).toContain('2 Drive Discs')
      expect(alert.textContent).toContain('1 W-Engine')
      expect(alert.textContent).toContain('1 Agent')
      expect(localStorage.getItem('zzz_disc_0')).toBe(rawDisc)
      expect(localStorage.getItem('zzz_wengine_0')).toBe(rawWengine)
      expect(localStorage.getItem('zzz_character_FutureAgent')).toBe(rawChar)

      fireEvent.click(within(alert).getByRole('button', { name: 'Reload' }))
      expect(reload).toHaveBeenCalledOnce()
      closeApp(app)
    })

    it('hides the notice when the outdated-tab banner takes over', async () => {
      localStorage.setItem('zzz_disc_0', rawDisc)
      const app = await openApp('discs', (name) => () => `The ${name} page`)
      await screen.findByText('The discs page')
      expect(screen.getAllByRole('alert')).toHaveLength(1)
      expect(screen.getByRole('alert').textContent).toContain('1 Drive Disc')

      await act(async () => {
        localStorage.setItem('zzz_db_ver', '10')
        window.dispatchEvent(new StorageEvent('storage', { key: 'zzz_db_ver' }))
      })
      const alerts = screen.getAllByRole('alert')
      expect(alerts).toHaveLength(1)
      expect(alerts[0].textContent).toContain(
        'Zenless Optimizer was updated in another tab.'
      )
      closeApp(app)
    })
  })
})
