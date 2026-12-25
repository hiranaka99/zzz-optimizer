import {
  createTestSandboxStorage,
  DBLocalStorage,
} from '@genshin-optimizer/common/database'
import {
  allDiscSlotKeys,
  type CharacterKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  type DatabaseContextObj,
  DatabaseProvider,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import PageOptimize from '@genshin-optimizer/zzz/page-optimize'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import App from './App'
import {
  linkEmptyInventory,
  openBuildsTab,
  switchAgent,
  testApp,
} from './optimizeTestUtils'

// The first import compiles the page. On a busy machine that takes long.
beforeAll(async () => {
  i18n.addResourceBundle('en', 'charNames_gen', charNames_gen)
  await import('@genshin-optimizer/zzz/page-characters')
}, 120000)

beforeEach(() => {
  for (const observer of ['ResizeObserver', 'IntersectionObserver'])
    vi.stubGlobal(
      observer,
      class {
        observe() {}
        disconnect() {}
      }
    )
  // Missing translations would hide the page for as long as they are retried.
  vi.stubGlobal('fetch', async () => Response.json({}))
})

afterEach(() => {
  cleanup()
  window.dispatchEvent(new Event('pagehide'))
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
  sessionStorage.clear()
})

const slow = { timeout: 10000 }

/** Saves a database as the last session left it. */
function save(agents: CharacterKey[], lastUsed?: CharacterKey) {
  fill(new ZzzDatabase(1, new DBLocalStorage(localStorage)), agents, lastUsed)
}
function fill(
  database: ZzzDatabase,
  agents: CharacterKey[],
  lastUsed?: CharacterKey
) {
  for (const key of agents) database.chars.getOrCreate(key)
  if (lastUsed) database.dbMeta.set({ optCharKey: lastUsed })
}

const stored = () => new ZzzDatabase(1, new DBLocalStorage(localStorage))
const storedAgents = () => stored().chars.keys
const lastUsed = () => stored().dbMeta.get().optCharKey

/** Opens the app at an address, as a new entry in the history of the tab. */
async function open(address: string) {
  history.pushState(null, '', `#${address}`)
  const view = render(<App />)
  await settle()
  return view
}

const settle = () => act(() => vi.dynamicImportSettled())
const address = () => location.hash.slice(1)

/** Waits for the Optimize page of an Agent. Its button opens the picker. */
const shows = (agent: string) =>
  screen.findByRole('button', { name: agent }, slow)

it('opens the Agent in the address, whichever was used last', async () => {
  save(['Anby', 'Billy'], 'Anby')
  await open('/optimize/Billy')
  await shows('Billy')
  expect(screen.queryByRole('button', { name: 'Anby' })).toBeNull()
  expect(address()).toBe('/optimize/Billy')
}, 60000)

/** Picks an Agent in the open Agent choice. */
const pick = async (agent: string) =>
  act(async () => {
    const dialog = await screen.findByRole('dialog', {}, slow)
    fireEvent.click(
      (
        await within(dialog).findByRole('heading', { name: agent }, slow)
      ).closest('button')!
    )
  })

const travel = (steps: number) =>
  act(async () => {
    const arrived = new Promise((resolve) =>
      window.addEventListener('popstate', resolve, { once: true })
    )
    history.go(steps)
    await arrived
  })

async function openFromHeader(path: string) {
  const links = within(screen.getByRole('banner')).getAllByRole('tab')
  await act(async () => {
    fireEvent.click(links.find((l) => l.getAttribute('href') === `#${path}`)!)
  })
  await settle()
}

it('moves between the Agents with Back and Forward', async () => {
  save(['Anby', 'Billy', 'Nicole'], 'Anby')
  await open('/optimize/Anby')
  await switchAgent('Anby', 'Billy')
  await switchAgent('Billy', 'Nicole')
  expect(address()).toBe('/optimize/Nicole')
  expect(document.title).toBe('Optimize - Nicole - Zenless Optimizer')
  await travel(-1)
  await shows('Billy')
  expect(address()).toBe('/optimize/Billy')
  expect(document.title).toBe('Optimize - Billy - Zenless Optimizer')
  await travel(-1)
  await shows('Anby')
  expect(address()).toBe('/optimize/Anby')
  expect(document.title).toBe('Optimize - Anby - Zenless Optimizer')
  await travel(2)
  await shows('Nicole')
  expect(address()).toBe('/optimize/Nicole')
  expect(document.title).toBe('Optimize - Nicole - Zenless Optimizer')
}, 60000)

it('names the open page in the browser tab, as the header does', async () => {
  const headerName = (path: string, name: string) =>
    within(
      within(screen.getByRole('banner'))
        .getAllByRole('tab', { selected: true })
        .find((tab) => tab.getAttribute('href') === `#${path}`)!
    ).getByLabelText(name)
  save(['Anby'], 'Anby')
  await open('/')
  expect(document.title).toBe('Zenless Optimizer')
  for (const [path, name] of [
    ['/discs', 'Discs'],
    ['/wengines', 'W-Engines'],
    ['/characters', 'Characters'],
    ['/settings', 'Settings'],
  ]) {
    await openFromHeader('/optimize')
    await shows('Anby')
    expect(document.title).toBe('Optimize - Anby - Zenless Optimizer')
    await openFromHeader(path)
    await waitFor(() => headerName(path, name), slow)
    expect(document.title).toBe(`${name} - Zenless Optimizer`)
  }
  await travel(-1)
  await shows('Anby')
  expect(document.title).toBe('Optimize - Anby - Zenless Optimizer')
  await travel(1)
  expect(document.title).toBe('Settings - Zenless Optimizer')
  await openFromHeader('/')
  expect(document.title).toBe('Zenless Optimizer')
  // The editor of an Agent opens on top of the roster.
  await open('/characters/Anby')
  expect(document.title).toBe('Characters - Zenless Optimizer')
}, 60000)

it('opens the Agent used last from the header, and leaves its own address out of the history', async () => {
  save(['Anby', 'Billy'], 'Anby')
  await open('/wengines')
  await openFromHeader('/optimize')
  await shows('Anby')
  expect(address()).toBe('/optimize/Anby')
  await switchAgent('Anby', 'Billy')
  await openFromHeader('/characters')
  await openFromHeader('/optimize')
  await shows('Billy')
  expect(address()).toBe('/optimize/Billy')
  // Once more from the page itself, which changes nothing.
  await openBuildsTab(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  const entries = history.length
  await openFromHeader('/optimize')
  await shows('Billy')
  const builds = { name: 'Optimize & Builds', selected: true }
  expect(screen.getByRole('tab', builds)).toBeTruthy()
  expect(history.length).toBe(entries)
  await travel(-1)
  expect(address()).toBe('/characters')
}, 60000)

const picker = () => screen.findByRole('dialog', {}, slow)
const heading = (name: string) =>
  screen.findByRole('heading', { name, hidden: true }, slow)

it.each<[string, CharacterKey[], CharacterKey | undefined]>([
  ['an empty roster', [], undefined],
  ['a roster without the Agent used last', ['Billy'], 'Anby'],
  ['a roster whose Agents were never opened', ['Billy'], undefined],
])(
  'asks which Agent to optimize for %s, and adds none',
  async (_, agents, last) => {
    save(agents, last)
    await open('/optimize')
    await picker()
    await heading('Choose an Agent to optimize')
    expect(address()).toBe('/optimize')
    expect(document.title).toBe('Optimize - Zenless Optimizer')
    expect(storedAgents()).toEqual(agents)
    expect(lastUsed()).toBe(last)
  },
  60000
)

it('adds a new Agent who is picked in the Agent choice', async () => {
  await open('/wengines')
  await openFromHeader('/optimize')
  // Closing the choice leaves a way back to it.
  fireEvent.keyDown(await picker(), { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  fireEvent.click(screen.getByRole('button', { name: 'Choose Agent' }))
  await pick('Anby')
  await shows('Anby')
  expect(address()).toBe('/optimize/Anby')
  expect(storedAgents()).toEqual(['Anby'])
  await switchAgent('Anby', 'Billy')
  expect(storedAgents()).toEqual(['Anby', 'Billy'])
  expect(lastUsed()).toBe('Billy')
  await travel(-2)
  expect(address()).toBe('/wengines')
}, 60000)

it('asks before it adds the Agent in the address', async () => {
  save(['Anby'], 'Anby')
  await open('/optimize/Billy')
  await heading('Add Billy to your roster?')
  expect(document.title).toBe('Optimize - Billy - Zenless Optimizer')
  expect(storedAgents()).toEqual(['Anby'])
  expect(lastUsed()).toBe('Anby')
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Add Billy' }))
  })
  await shows('Billy')
  expect(address()).toBe('/optimize/Billy')
  expect(storedAgents()).toEqual(['Anby', 'Billy'])
  expect(lastUsed()).toBe('Billy')
}, 60000)

it('leads to the Agent choice when the player doesn’t add the Agent', async () => {
  save(['Anby'], 'Anby')
  await open('/optimize/Billy')
  await heading('Add Billy to your roster?')
  fireEvent.click(screen.getByRole('button', { name: 'Choose another Agent' }))
  await heading('Choose an Agent to optimize')
  expect(address()).toBe('/optimize')
  expect(storedAgents()).toEqual(['Anby'])
  expect(lastUsed()).toBe('Anby')
  await pick('Anby')
  await shows('Anby')
  expect(address()).toBe('/optimize/Anby')
}, 60000)

it('goes on to the Agent used last when the player reloads the Agent choice', async () => {
  save(['Anby'], 'Anby')
  await open('/optimize/Billy')
  await heading('Add Billy to your roster?')
  fireEvent.click(screen.getByRole('button', { name: 'Choose another Agent' }))
  await heading('Choose an Agent to optimize')
  cleanup()
  // A reload keeps the history entry with its state, but is a new document.
  vi.spyOn(performance, 'timeOrigin', 'get').mockReturnValue(1)
  render(<App />)
  await shows('Anby')
  expect(address()).toBe('/optimize/Anby')
}, 60000)

it('keeps the open Agent in the history when Optimize in the header opens another one', async () => {
  save(['Anby', 'Billy'], 'Anby')
  await open('/optimize/Billy')
  await shows('Billy')
  await inOtherTab(({ database }) =>
    database.dbMeta.set({ optCharKey: 'Anby' })
  )
  await shows('Billy')
  await openFromHeader('/optimize')
  await shows('Anby')
  await travel(-1)
  await shows('Billy')
  expect(address()).toBe('/optimize/Billy')
}, 60000)

it.each([
  '/optimize/Unknown',
  '/optimize/anby',
  '/optimize/constructor',
  '/optimize/__proto__',
  '/optimize/Anby/more',
  '/optimize/%E0%A4%A',
  '/characters/Unknown',
  '/characters/constructor',
  '/characters/Anby/more',
  '/unknown',
  '/unknown/Anby',
  '/Discs',
])(
  'says that there is nothing at %s, and links on',
  async (unknown) => {
    const errors = vi.spyOn(console, 'error')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    save(['Anby'], 'Anby')
    await open(unknown)
    await heading('Page not found')
    screen.getByText(
      /^.(optimize|characters)/.test(unknown)
        ? 'There is no Agent with the name in this address.'
        : 'There is nothing at this address.'
    )
    expect(errors).not.toHaveBeenCalled()
    expect(address()).toBe(unknown)
    expect(document.title).toBe('Zenless Optimizer')
    expect(storedAgents()).toEqual(['Anby'])
    expect(lastUsed()).toBe('Anby')
    expect(
      screen.getByRole('link', { name: 'Open Characters' }).getAttribute('href')
    ).toBe('#/characters')
    await act(async () => {
      fireEvent.click(screen.getByRole('link', { name: 'Open Optimize' }))
    })
    await shows('Anby')
  },
  60000
)

it('ignores a slash at the end of the address', async () => {
  save(['Anby', 'Billy'], 'Anby')
  await open('/optimize/Billy/')
  await shows('Billy')
  expect(document.title).toBe('Optimize - Billy - Zenless Optimizer')
  cleanup()
  await open('/optimize/')
  await shows('Billy')
  expect(address()).toBe('/optimize/Billy')
}, 60000)

it('still leads from the Characters address of an Agent who isn’t in the roster to the roster', async () => {
  save(['Anby'])
  await open('/characters/Billy')
  await waitFor(() => expect(address()).toBe('/characters'), slow)
  expect(storedAgents()).toEqual(['Anby'])
}, 60000)

/** The link to the Optimize page of an Agent, which is a real one of its own. */
async function optimizeLink(agent: string) {
  const link = await screen.findByRole<HTMLAnchorElement>(
    'link',
    { name: `Open ${agent} in Optimize` },
    slow
  )
  expect(link.textContent).toBe('Optimize')
  expect(link.parentElement!.closest('a, button, [role=button]')).toBeNull()
  expect(link.tabIndex).toBe(0)
  return link
}
const follow = async (link: HTMLElement) => {
  await act(async () => {
    fireEvent.click(link)
  })
  await settle()
}
const editor = (agent: string) =>
  screen.findByRole('dialog', { name: `Edit ${agent}` }, slow)

it('opens the Optimize page of an Agent from their roster card, which still opens the editor', async () => {
  save(['Anby', 'Billy'], 'Anby')
  await open('/characters')
  const link = await optimizeLink('Billy')
  expect(link.getAttribute('href')).toBe('#/optimize/Billy')
  await follow(link)
  await shows('Billy')
  expect(address()).toBe('/optimize/Billy')
  await travel(-1)
  expect(address()).toBe('/characters')
  await act(async () => {
    fireEvent.click(
      await screen.findByRole('button', { name: 'Edit Billy' }, slow)
    )
  })
  await editor('Billy')
  expect(address()).toBe('/characters/Billy')
}, 60000)

it('opens the Optimize page of a newly added Agent from the editor', async () => {
  save(['Anby'], 'Anby')
  await open('/characters')
  fireEvent.click(
    await screen.findByRole('button', { name: 'Add Character' }, slow)
  )
  await pick('Billy')
  await editor('Billy')
  const link = await optimizeLink('Billy')
  expect(link.getAttribute('href')).toBe('#/optimize/Billy')
  // Typed but not confirmed. Leaving the field saves it, as Done does.
  const level = screen.getByRole<HTMLInputElement>('spinbutton', {
    name: 'Level',
  })
  act(() => level.focus())
  fireEvent.change(level, { target: { value: '42' } })
  act(() => link.focus())
  await follow(link)
  await shows('Billy')
  expect(address()).toBe('/optimize/Billy')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.body.style.overflow).toBe('')
  expect(stored().chars.get('Billy')?.level).toBe(42)
  await travel(-1)
  await editor('Billy')
  expect(address()).toBe('/characters/Billy')
}, 60000)

it('opens the Optimize page of a teammate from their card, and goes back to the Agent', async () => {
  save(['Anby', 'Billy'], 'Anby')
  const { teams } = stored()
  teams.getOrCreate('Anby')
  teams.setTeammate('Anby', 'Billy', 0)
  await open('/optimize/Anby')
  const link = await optimizeLink('Billy')
  expect(link.getAttribute('href')).toBe('#/optimize/Billy')
  await follow(link)
  await waitFor(
    () => expect(screen.queryByRole('button', { name: 'Anby' })).toBeNull(),
    slow
  )
  await shows('Billy')
  expect(address()).toBe('/optimize/Billy')
  await travel(-1)
  await optimizeLink('Billy')
  await shows('Anby')
  expect(address()).toBe('/optimize/Anby')
}, 60000)

it('keeps the links while Live Import locks the inventory', async () => {
  save(['Anby', 'Billy'], 'Anby')
  const database = stored()
  database.teams.getOrCreate('Anby')
  database.teams.setTeammate('Anby', 'Billy', 0)
  await linkEmptyInventory(database)
  await open('/characters')
  const button = (name: string) =>
    screen.findByRole<HTMLButtonElement>('button', { name }, slow)
  expect((await button('Add Character')).disabled).toBe(true)
  await follow(await optimizeLink('Billy'))
  await shows('Billy')
  expect(address()).toBe('/optimize/Billy')
  await openFromHeader('/characters')
  fireEvent.click(await button('Edit Anby'))
  expect((await button('Delete Character')).disabled).toBe(true)
  const link = await optimizeLink('Anby')
  expect(link.getAttribute('aria-disabled')).toBeNull()
  await follow(link)
  await shows('Anby')
  expect(address()).toBe('/optimize/Anby')
  await follow(await optimizeLink('Billy'))
  await waitFor(() => expect(address()).toBe('/optimize/Billy'))
}, 60000)

it('leaves the link out of the editor on the Optimize page', async () => {
  save(['Anby'], 'Anby')
  await open('/optimize/Anby')
  await shows('Anby')
  const card = await screen.findByRole(
    'button',
    { name: /^Anby.*Lv\. 60/ },
    slow
  )
  fireEvent.click(card)
  const dialog = within(await editor('Anby'))
  await dialog.findByRole('button', { name: 'Delete Character' }, slow)
  expect(dialog.queryByRole('link')).toBeNull()
}, 60000)

/** Works on the databases in another tab, which this one then hears about. */
async function inOtherTab(work: (tab: DatabaseContextObj) => void) {
  const tab = renderHook(useDatabaseContext, { wrapper: DatabaseProvider })
  act(() => work(tab.result.current))
  tab.unmount()
  await act(async () => {
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'zzz_databaseRevision' })
    )
  })
  await settle()
}

/** Switches to the second database, with these Agents. */
const switchDatabase = (agents: CharacterKey[], lastUsed?: CharacterKey) =>
  inOtherTab(({ database, databases, setDatabase }) => {
    fill(databases[1], agents, lastUsed)
    expect(databases[1].swapStorage(database)).toBe(true)
    setDatabase(1, databases[1])
  })
const databaseName = () =>
  within(screen.getByRole('banner')).getByText(/^Database \d$/).textContent

it('keeps the address when the new database has the Agent', async () => {
  save(['Anby', 'Billy'], 'Anby')
  await open('/optimize/Billy')
  await shows('Billy')
  await switchDatabase(['Nicole', 'Billy'], 'Nicole')
  expect(databaseName()).toBe('Database 2')
  await shows('Billy')
  expect(address()).toBe('/optimize/Billy')
  await waitFor(() => expect(lastUsed()).toBe('Billy'))
}, 60000)

it('goes to the last Agent of a new database that doesn’t have the Agent', async () => {
  save(['Billy'], 'Billy')
  await open('/wengines')
  await openFromHeader('/optimize')
  await shows('Billy')
  await switchDatabase(['Anby', 'Nicole'], 'Nicole')
  expect(databaseName()).toBe('Database 2')
  await shows('Nicole')
  expect(address()).toBe('/optimize/Nicole')
  expect(document.title).toBe('Optimize - Nicole - Zenless Optimizer')
  expect(storedAgents()).toEqual(['Anby', 'Nicole'])
  await travel(-1)
  expect(address()).toBe('/wengines')
}, 60000)

it('goes to the Agent choice in a new database without the Agent or a last one', async () => {
  save(['Billy'], 'Billy')
  await open('/optimize/Billy')
  await shows('Billy')
  await switchDatabase([])
  await heading('Choose an Agent to optimize')
  expect(address()).toBe('/optimize')
  expect(document.title).toBe('Optimize - Zenless Optimizer')
  expect(storedAgents()).toEqual([])
}, 60000)

it('doesn’t add the Agent back after another tab deleted them', async () => {
  save(['Anby', 'Billy'], 'Billy')
  await open('/optimize/Billy')
  await shows('Billy')
  await inOtherTab(({ database }) => database.chars.remove('Billy'))
  await heading('Choose an Agent to optimize')
  expect(address()).toBe('/optimize')
  expect(storedAgents()).toEqual(['Anby'])
}, 60000)

it('keeps asking for the Agent in the address while another tab edits the database', async () => {
  save(['Anby'], 'Anby')
  await open('/optimize/Billy')
  await heading('Add Billy to your roster?')
  await inOtherTab(({ database }) => database.chars.set('Anby', { level: 60 }))
  await heading('Add Billy to your roster?')
  expect(address()).toBe('/optimize/Billy')
}, 60000)

it('keeps showing its Agent when another tab uses a different one', async () => {
  save(['Anby', 'Billy'], 'Billy')
  await open('/optimize/Billy')
  await shows('Billy')
  await inOtherTab(({ database }) =>
    database.dbMeta.set({ optCharKey: 'Anby' })
  )
  await shows('Billy')
  expect(address()).toBe('/optimize/Billy')
  // Saving its own Agent again would make the other tab answer, and so on.
  expect(lastUsed()).toBe('Anby')
}, 60000)

it('hides the scroll button on phones', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width'),
    addEventListener() {},
    removeEventListener() {},
  }))
  save(['Anby'], 'Anby')
  await open('/characters')
  const scroll = () => screen.queryByLabelText('scroll back to top')
  expect(scroll()).toBeTruthy()
  cleanup()
  await open('/optimize/Anby')
  await shows('Anby')
  expect(scroll()).toBeNull()
}, 60000)

it('asks for the Agent in the address while Live Import manages the roster, and can add them for planning', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.chars.getOrCreate('Anby')
  await linkEmptyInventory(database)
  const app = await testApp()
  render(app(database, <PageOptimize />, '/optimize/Billy'))
  await heading('Add Billy to your roster?')
  expect(database.chars.get('Billy')).toBeUndefined()
  fireEvent.click(screen.getByRole('button', { name: 'Add Billy' }))
  await shows('Billy')
  expect(database.chars.get('Billy')).toBeTruthy()
}, 60000)

it('keeps the open tab while it checks what another tab saved', async () => {
  save(['Anby', 'Billy'], 'Anby')
  const { teams } = stored()
  teams.getOrCreate('Anby')
  // The page waits until a squad with a target has been checked.
  teams.setTargetHit('Anby', { sheet: 'stat', name: 'atk', dim: 'final' })
  await open('/optimize/Anby')
  await openBuildsTab(
    await screen.findByRole('tab', { name: 'Optimize & Builds' }, slow)
  )
  const titles = vi.spyOn(document, 'title', 'set')
  await inOtherTab(({ database }) => database.chars.set('Billy', { level: 60 }))
  await shows('Anby')
  expect(titles).not.toHaveBeenCalled()
  expect(document.title).toBe('Optimize - Anby - Zenless Optimizer')
  const builds = { name: 'Optimize & Builds', selected: true }
  expect(await screen.findByRole('tab', builds)).toBeTruthy()
  // An Agent without a squad starts on Setup.
  await switchAgent('Anby', 'Billy')
  const setup = { name: 'Setup', selected: true }
  expect(await screen.findByRole('tab', setup)).toBeTruthy()
}, 60000)

it('keeps the previous page in the history when Optimize has no Agent to open', async () => {
  await open('/characters')
  await openFromHeader('/optimize')
  await heading('Choose an Agent to optimize')
  await travel(-1)
  expect(address()).toBe('/characters')
}, 60000)

it('keeps a running search and Undo when another tab opens a teammate in Optimize, while real edits still reload', async () => {
  save(['Anby', 'Billy'], 'Anby')
  const db = stored()
  db.teams.getOrCreate('Anby')
  db.teams.setTeammate('Anby', 'Billy', 0)
  const wengineId = db.wengines.new(initialWengine('DemaraBatteryMarkII'))
  const discIds = Object.fromEntries(
    allDiscSlotKeys.map((slotKey) => [
      slotKey,
      db.discs.new({
        slotKey,
        setKey: 'AstralVoice',
        rarity: 'S',
        level: 15,
        mainStatKey: discSlotToMainStatKeys[slotKey][0],
        substats: [],
        location: '',
        lock: false,
        trash: false,
      }),
    ])
  ) as Record<(typeof allDiscSlotKeys)[number], string>
  const target = { sheet: 'stat', name: 'atk', dim: 'final' } as const
  db.teams.setTargetHit('Anby', target)
  const configId = db.optConfigs.new({
    wEngineTypes: ['stun'],
    optWengine: true,
    useEquipped: true,
    useEquippedWengine: true,
  })
  db.teams.setTeammateOptConfigId('Anby', 'Anby', configId)
  db.optConfigs.newOrSetGeneratedBuildList(configId, {
    buildDate: 1,
    target,
    builds: [{ value: 100, wengineId, discIds }],
  })
  // Billy has never been opened in Optimize yet (no saved team).
  expect(db.teams.get('Billy')).toBeUndefined()

  const workers: {
    terminate: ReturnType<typeof vi.fn>
    onmessage?: (e: MessageEvent) => void
  }[] = []
  vi.stubGlobal(
    'Worker',
    class {
      terminate = vi.fn()
      onmessage?: (e: MessageEvent) => void
      constructor() {
        workers.push(this)
      }
      postMessage() {}
    }
  )

  await open('/optimize/Anby')
  await shows('Anby')
  await openBuildsTab(
    await screen.findByRole('tab', { name: 'Optimize & Builds' }, slow)
  )

  // Equip the saved build so Undo is available, then start a search.
  fireEvent.click(
    await screen.findByRole('button', { name: /Review build 1/i }, slow)
  )
  fireEvent.click(
    await screen.findByRole('button', { name: 'Confirm equip' }, slow)
  )
  await settle()
  const undoButton = { name: /undo.*build 1.*Anby/i }
  expect(await screen.findByRole('button', undoButton, slow)).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: /^optimize$/i }))
  await settle()
  await waitFor(() => expect(workers).toHaveLength(1), slow)
  const [worker] = workers
  act(() => {
    worker.onmessage?.(
      new MessageEvent('message', {
        data: {
          ty: 'progress',
          total: 100,
          computed: 10,
          remaining: 90,
          skipped: 0,
          failed: 0,
          best: 100,
        },
      })
    )
  })
  expect(
    screen.getByRole('progressbar', { name: 'Search progress' })
  ).toBeTruthy()

  // Simulate another tab opening Billy's Optimize page from the teammate link.
  const otherContainer = document.createElement('div')
  document.body.appendChild(otherContainer)
  const otherTab = render(
    <ThemeProvider theme={theme}>
      <DatabaseProvider>
        <MemoryRouter initialEntries={['/optimize/Billy']}>
          <Routes>
            <Route path="/optimize/*" element={<PageOptimize />} />
          </Routes>
        </MemoryRouter>
      </DatabaseProvider>
    </ThemeProvider>,
    { container: otherContainer }
  )
  await within(otherContainer).findByRole('button', { name: 'Billy' }, slow)
  otherTab.unmount()
  otherContainer.remove()

  expect(lastUsed()).toBe('Billy')
  expect(stored().teams.get('Billy')).toBeUndefined()

  // Return to the first tab.
  await act(async () => {
    window.dispatchEvent(new StorageEvent('storage', { key: 'zzz_dbMeta' }))
    document.dispatchEvent(new Event('visibilitychange'))
  })

  // The search keeps running and Undo stays.
  expect(worker.terminate).not.toHaveBeenCalled()
  expect(
    screen.getByRole('progressbar', { name: 'Search progress' })
  ).toBeTruthy()
  expect(screen.getByRole('button', undoButton)).toBeTruthy()

  // A real edit in another tab still reloads the first tab, stopping the search and clearing Undo.
  await inOtherTab(({ database }) =>
    database.discs.set(discIds['1'], { lock: true })
  )
  await waitFor(() => expect(worker.terminate).toHaveBeenCalledOnce(), slow)
  expect(screen.queryByRole('button', undoButton)).toBeNull()

  // Opening /optimize without an Agent still restores the Agent used last.
  cleanup()
  await open('/optimize')
  await shows('Billy')
  expect(address()).toBe('/optimize/Billy')
}, 60000)
