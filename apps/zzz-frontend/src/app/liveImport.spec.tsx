import {
  DBLocalStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import {
  getSlotSummary,
  type LiveSnapshot,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import initial from '@genshin-optimizer/zzz/db/liveImport/examples/01-initial-connection.json'
import late from '@genshin-optimizer/zzz/db/liveImport/examples/02-late-connection.json'
import swap from '@genshin-optimizer/zzz/db/liveImport/examples/03-equipment-swap-and-unequip.json'
import upgrade from '@genshin-optimizer/zzz/db/liveImport/examples/04-upgrade-and-progression.json'
import removal from '@genshin-optimizer/zzz/db/liveImport/examples/05-confirmed-removal.json'
import gap from '@genshin-optimizer/zzz/db/liveImport/examples/06-interrupted-capture-and-resync.json'
import change from '@genshin-optimizer/zzz/db/liveImport/examples/07-new-login-and-account-switch.json'
import tabs from '@genshin-optimizer/zzz/db/liveImport/examples/08-competing-tabs-and-handover.json'
import invalid from '@genshin-optimizer/zzz/db/liveImport/examples/09-invalid-messages.json'
import {
  connectLiveImport,
  DatabaseProvider,
  LiveImportProvider,
  type LiveImportState,
  loadLiveImportClient,
  useDatabaseContext,
  useLiveImport,
} from '@genshin-optimizer/zzz/db-ui'
import { i18n as appI18n } from '@genshin-optimizer/zzz/i18n'
import PageSettings from '@genshin-optimizer/zzz/page-settings'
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
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import discNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/discNames_gen.json'
import wengineNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/wengineNames_gen.json'
import page_settings from '../../../../libs/zzz/localization/assets/locales/en/page_settings.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'

class Fetcher {
  static sockets: Fetcher[] = []
  onmessage?: (event: { data: unknown }) => void
  onclose?: (event: { code: number }) => void
  closed?: number
  sent: unknown[] = []
  constructor(readonly url: string) {
    Fetcher.sockets.push(this)
  }
  send(data: string) {
    this.sent.push(JSON.parse(data))
  }
  close(code = 1000) {
    this.closed = code
  }
  emit(...messages: unknown[]) {
    for (const message of messages)
      this.onmessage?.({ data: JSON.stringify(message) })
  }
}

function connect(origin = 'http://localhost:4200') {
  vi.stubGlobal('WebSocket', Fetcher)
  let state: LiveImportState
  const index = Fetcher.sockets.length
  const stop = connectLiveImport(origin, (next) => {
    state = next
  })
  return { state: () => state, stop, socket: () => Fetcher.sockets[index] }
}

afterEach(() => {
  // Unmounting flushes pending slot backups.
  cleanup()
  localStorage.clear()
  Fetcher.sockets = []
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function serverMessages(example: {
  steps: { direction: string; message: unknown }[]
}) {
  return example.steps
    .filter((step) => step.direction === 'server_to_client')
    .map((step) => step.message)
}
const login = serverMessages(initial)

it('does not republish a repeated Fetcher status', () => {
  const { socket, state } = connect()
  socket().emit(...login.slice(0, 3))
  const waiting = state()
  socket().emit(login[2])
  expect(state()).toBe(waiting)
})

it('waits for complete verified inventory before offering review', () => {
  const { socket, state } = connect()
  expect(socket().url).toBe('ws://127.0.0.1:23314/ws')
  expect(state().status).toBe('connecting')
  socket().emit(...login.slice(0, 3))
  expect(state().status).toBe('waitingForLogin')
  socket().emit(...login.slice(3, -1))
  expect(state()).toEqual({ status: 'waitingForInventory' })
  socket().emit(login.at(-1))
  expect(state()).toEqual({ status: 'reviewRequired', snapshot: login.at(-1) })
})

it.each(invalid.cases.filter((c) => c.direction === 'server_to_client'))(
  'rejects $name before delivery',
  ({ message }) => {
    const { socket, state } = connect()
    socket().emit(...login.slice(0, -1), {
      ...message,
      runId: initial.steps[0].message.runId,
    })
    expect(state()).toEqual({ status: 'invalidMessage' })
    expect(socket().closed).toBe(4001)
  }
)

it('rejects unknown fields, duplicate substats and malformed IDs in both snapshots and deltas', () => {
  const original = login.at(-1) as LiveSnapshot
  const disc = original.discs[0]
  const engine = original.wengines[0]
  const agent = original.agents[0]
  for (const [section, row] of [
    ['discs', { ...disc, unknown: true }],
    ['discs', { ...disc, id: 'disc:0100' }],
    [
      'discs',
      {
        ...disc,
        substats: [
          disc.substats[0],
          disc.substats[0],
          ...disc.substats.slice(2),
        ],
      },
    ],
    [
      'discs',
      {
        ...disc,
        substats: [
          { ...disc.substats[0], extra: 1 },
          ...disc.substats.slice(1),
        ],
      },
    ],
    ['wengines', { ...engine, id: 'wengine:-1' }],
    ['wengines', { ...engine, extra: 1 }],
    ['agents', { ...agent, unknown: false }],
    ['agents', { ...agent, potential: 0.1 }],
  ] as const) {
    const { protocolVersion, runId, captureSession, account } = original
    for (const frame of [
      { ...original, [section]: [row, ...original[section].slice(1)] },
      {
        protocolVersion,
        runId,
        captureSession,
        account,
        type: 'delta',
        baseSeq: 1,
        seq: 2,
        [section]: { upsert: [row] },
      },
    ]) {
      const { socket, state } = connect()
      socket().emit(
        ...login.slice(0, frame.type === 'snapshot' ? -1 : undefined),
        frame
      )
      expect(state().status, JSON.stringify(frame)).toBe('invalidMessage')
      expect(socket().closed).toBe(4001)
    }
  }
})

it('publishes immutable snapshots and reuses untouched rows across deltas', () => {
  const { socket, state } = connect()
  socket().emit(...login)
  const initial = state().snapshot!
  expect(Object.isFrozen(initial.discs[0].substats[0])).toBe(true)
  socket().emit(...serverMessages(swap))
  const folded = state().snapshot!
  expect(folded.discs[3]).toBe(initial.discs[3])
  expect(Object.isFrozen(folded.discs[0])).toBe(true)
  expect(Object.isFrozen(folded.discs)).toBe(true)
  expect(Object.isFrozen(folded)).toBe(true)
})

it('folds equipment swaps, upgrades and removals atomically by ID, ignoring duplicates', () => {
  const { socket, state } = connect()
  socket().emit(...login, ...serverMessages(swap))
  expect(state().snapshot?.discs.map((d) => d.location)).toEqual([
    'Anby',
    'Nekomata',
    '',
    '',
  ])
  expect(state().snapshot?.wengines.map((w) => w.location)).toEqual([
    '',
    'Nekomata',
    '',
    '',
  ])
  socket().emit(...serverMessages(upgrade))
  const upgraded = state().snapshot!
  expect(upgraded.agents[1]).toMatchObject({ level: 60, promotion: 5 })
  expect(upgraded.agents[1]).not.toHaveProperty('potential')
  expect(upgraded.wengines[1]).toMatchObject({ level: 60, phase: 3 })
  expect(upgraded.discs[3].level).toBe(15)
  socket().emit(
    ...serverMessages(swap),
    ...serverMessages(upgrade),
    login.at(-1)
  )
  expect(state().snapshot).toBe(upgraded)
  socket().emit(...serverMessages(removal))
  expect(state().snapshot?.discs.map((d) => d.id)).toEqual([
    'disc:100',
    'disc:101',
  ])
  expect(state().snapshot?.wengines.map((w) => w.id)).toEqual([
    'wengine:55',
    'wengine:56',
    'wengine:57',
  ])
})

const [missed, request, fresh, stale, , unavailable] = gap.steps.map(
  (s) => s.message
)

it('requests one full resync after a gap, ignoring intervening deltas and old snapshots', () => {
  const { socket, state } = connect()
  socket().emit(...login, missed, missed, ...serverMessages(swap), login.at(-1))
  expect(socket().sent).toEqual([request])
  expect(state()).toEqual({ status: 'resyncing' })
  socket().emit(fresh)
  expect(state()).toEqual({ status: 'reviewRequired', snapshot: fresh })
})

const changed = serverMessages(change)

it('keeps stale capture blocked until a new login and rejects delayed messages from the old session', () => {
  const { socket, state } = connect()
  socket().emit(...login, stale, unavailable, ...login.slice(-2), fresh)
  expect(state()).toEqual({ status: 'outOfDate' })
  socket().emit(...changed.slice(0, 2), fresh)
  expect(state()).toEqual({ status: 'waitingForInventory' })
  socket().emit(...changed.slice(2), stale, fresh, missed)
  expect(state().snapshot).toMatchObject({
    captureSession: 2,
    seq: 2,
    account: { id: 'Europe:20000002' },
  })
})

it('discards standby inventory and requires a fresh snapshot after promotion across sites', () => {
  const first = connect()
  const second = connect('http://localhost:4300')
  const messages = tabs.steps.map((s) => s.message)
  first.socket().emit(...messages.slice(0, 4))
  expect(first.state().snapshot?.seq).toBe(1)
  second
    .socket()
    .emit(...messages.slice(4, 7), messages[9], messages[3], messages[7])
  expect(second.state()).toEqual({
    status: 'standby',
    activeOrigin: 'http://localhost:4200',
  })
  expect(second.socket().sent).toEqual([])
  first.socket().emit(messages[7], messages[11], messages[14])
  expect(first.state()).toEqual({
    status: 'standby',
    activeOrigin: 'http://localhost:4300',
  })
  second.socket().emit(messages[12])
  expect(second.state()).toEqual({ status: 'waitingForInventory' })
  second.socket().emit(...messages.slice(13))
  expect(second.state().snapshot?.seq).toBe(3)
})

it('requires a ready status and the announced account, run and sequence for a late connection', () => {
  const { socket, state } = connect('http://localhost:4300')
  const [hello, lease, ready, snapshot, delta] = late.steps.map(
    (s) => s.message
  )
  socket().emit(hello, lease, snapshot)
  expect(state().snapshot).toBeUndefined()
  socket().emit(ready, { ...snapshot, seq: 2 })
  expect(state().snapshot).toBeUndefined()
  socket().emit(snapshot, delta)
  expect(state().snapshot?.seq).toBe(4)
  socket().emit({
    ...delta,
    baseSeq: 4,
    seq: 5,
    account: change.steps[0].message.account,
  })
  expect(state()).toEqual({ status: 'invalidMessage' })
  const other = connect('http://localhost:4300')
  other.socket().emit(hello, lease, ready, { ...snapshot, runId: 'other' })
  expect(other.state()).toEqual({ status: 'invalidMessage' })
})

it('retries through startup and reconnects without reviving an obsolete login or old socket', () => {
  vi.useFakeTimers()
  const { socket, state, stop } = connect()
  socket().onclose?.({ code: 1006 })
  expect(state()).toEqual({ status: 'disconnected' })
  vi.advanceTimersToNextTimer()
  const next = Fetcher.sockets[1]
  next.emit(...login, ...changed.slice(0, 3))
  expect(state().snapshot?.seq).toBe(1)
  next.onclose?.({ code: 1001 })
  expect(state().snapshot).toBeUndefined()
  vi.advanceTimersToNextTimer()
  const reconnected = Fetcher.sockets[2]
  reconnected.emit(...login)
  next.emit(changed[2])
  expect(state().snapshot).toBeUndefined()
  reconnected.emit(...changed)
  expect(state().snapshot?.seq).toBe(2)
  stop()
  expect(reconnected.closed).toBe(1000)
  reconnected.onclose?.({ code: 1000 })
  vi.runAllTimers()
  expect(Fetcher.sockets.length).toBe(3)
})

it.each([
  ['{', 'invalidMessage', 4001],
  [new Blob(), 'invalidMessage', 1003],
  ['{"protocolVersion":2,"type":"pong"}', 'incompatible', 4000],
  ['{"protocolVersion":1,"type":"pong","extra":true}', 'invalidMessage', 4001],
] as const)(
  'rejects invalid frames and ignores subsequent data (%s)',
  (data, status, code) => {
    const { socket, state } = connect()
    socket().onmessage?.({ data })
    socket().emit(...login)
    expect(state()).toEqual({ status })
    expect(socket().closed).toBe(code)
  }
)

it.each(['null', 'http://localhost:4300/', 'chrome-extension://abc'])(
  'never connects from %s',
  (origin) => {
    expect(connect(origin).state()).toEqual({ status: 'unsupported' })
    expect(Fetcher.sockets).toHaveLength(0)
  }
)

it('lets any hosted site opt in; ZZZ-Fetcher decides whether it may connect', () => {
  vi.stubGlobal('origin', 'https://optimizer.example')
  vi.stubGlobal('WebSocket', Fetcher)
  render(page())
  const toggle = screen.getByLabelText<HTMLInputElement>('Live Import')
  expect(toggle.disabled).toBe(false)
  fireEvent.click(toggle)
  expect(Fetcher.sockets.map((socket) => socket.url)).toEqual([
    'ws://127.0.0.1:23314/ws',
  ])
  act(() =>
    Fetcher.sockets[0].emit(
      login[0],
      {
        ...initial.steps[1].message,
        activeOrigin: 'https://optimizer.example',
      },
      ...login.slice(2)
    )
  )
  expect(screen.getByRole('status').textContent).toContain('Review required')
})

it('links to ZZZ-Fetcher whether Live Import is off or on', () => {
  vi.stubGlobal('origin', 'https://optimizer.example')
  vi.stubGlobal('WebSocket', Fetcher)
  render(page())
  const link = () => screen.getByRole('link', { name: 'Get ZZZ-Fetcher' })
  expect(link().getAttribute('href')).toBe(
    'https://github.com/hiranaka99/ZZZ-Fetcher'
  )
  fireEvent.click(screen.getByLabelText('Live Import'))
  act(() => Fetcher.sockets[0].onclose?.({ code: 1006 }))
  expect(link().getAttribute('target')).toBe('_blank')
  expect(screen.getByRole('status').textContent).not.toContain('Get ZZZ')
})

it.each([
  [
    'https://optimizer.example',
    'Disconnected. Start Live Import in ZZZ-Fetcher, and add https://optimizer.example under More settings → Extra Zenless Optimizer sites. This site will retry automatically.',
  ],
  [
    'http://localhost:4200',
    'Disconnected. Start Live Import in ZZZ-Fetcher. This site will retry automatically.',
  ],
])(
  'on %s, a refused or missing Fetcher explains what to set',
  (origin, text) => {
    vi.stubGlobal('origin', origin)
    vi.stubGlobal('WebSocket', Fetcher)
    render(page())
    fireEvent.click(screen.getByLabelText('Live Import'))
    // A refused handshake looks the same as no Fetcher: the socket closes.
    act(() => Fetcher.sockets[0].onclose?.({ code: 1006 }))
    expect(screen.getByRole('status').textContent).toBe(text)
  }
)

it('waits on standby while a tab on another allowed site holds the lease', () => {
  const { socket, state } = connect()
  socket().emit(login[0], {
    ...initial.steps[1].message,
    role: 'standby',
    activeOrigin: 'https://optimizer.example',
  })
  expect(state()).toEqual({
    status: 'standby',
    activeOrigin: 'https://optimizer.example',
  })
})

it('retains the login requirement after reconnect until a new capture, even if the old one reports ready', () => {
  vi.useFakeTimers()
  const { socket, state } = connect()
  socket().emit(...login, stale)
  socket().onclose?.({ code: 1006 })
  vi.advanceTimersToNextTimer()
  const reconnected = Fetcher.sockets[1]
  reconnected.emit(...login)
  expect(state()).toEqual({ status: 'outOfDate' })
  reconnected.emit(
    {
      ...change.steps[0].message,
      state: 'unverifiable_account',
      account: {
        status: 'unverifiable',
        reason: 'missing_account_uid',
        message: 'Missing UID',
      },
    },
    ...changed
  )
  expect(state()).toEqual({ status: 'unverifiable' })
})

it('withdraws active data on Fetcher errors and explains incompatible versions', () => {
  const { socket, state } = connect()
  socket().emit(...login, unavailable)
  expect(state()).toEqual({ status: 'outOfDate' })
  socket().emit({
    ...unavailable,
    code: 'incompatible_version',
    fatal: true,
    closeCode: 4000,
  })
  expect(state()).toEqual({ status: 'incompatible' })
  const other = connect()
  other.socket().onclose?.({ code: 4000 })
  expect(other.state()).toEqual({ status: 'incompatible' })
})

it('keeps the gap sequence floor through reconnect, but accepts a new run at sequence one', () => {
  vi.useFakeTimers()
  const { socket, state } = connect()
  socket().emit(...login, missed)
  socket().onclose?.({ code: 1006 })
  vi.advanceTimersToNextTimer()
  const reconnected = Fetcher.sockets[1]
  reconnected.emit(...login)
  expect(state().snapshot).toBeUndefined()
  reconnected.emit(fresh)
  expect(state().snapshot?.seq).toBe(3)
  reconnected.onclose?.({ code: 1001 })
  vi.advanceTimersToNextTimer()
  Fetcher.sockets[2].emit(...serverMessages(tabs).slice(0, 4))
  expect(state().snapshot?.seq).toBe(1)
})

it('rejects a changed identity within the same login, including during initial capture', () => {
  const { socket, state } = connect()
  socket().emit(
    ...login.slice(0, -2),
    { ...change.steps[1].message, captureSession: 1 },
    { ...change.steps[2].message, captureSession: 1 }
  )
  expect(state()).toEqual({ status: 'invalidMessage' })
})

it('recovers when the browser initially refuses to open a socket', () => {
  vi.useFakeTimers()
  vi.stubGlobal(
    'WebSocket',
    class {
      constructor() {
        throw new Error('Unavailable')
      }
    }
  )
  const states: LiveImportState[] = []
  const stop = connectLiveImport('http://localhost:4200', (state) =>
    states.push(state)
  )
  expect(states.at(-1)).toEqual({ status: 'disconnected' })
  vi.stubGlobal('WebSocket', Fetcher)
  vi.advanceTimersToNextTimer()
  Fetcher.sockets[0].emit(...login)
  expect(states.at(-1)?.status).toBe('reviewRequired')
  stop()
})

it.each([
  { activeOrigin: 'http://localhost:4300' },
  { activeOrigin: 'http://localhost:4200/' },
  { activeClientId: 'someone-else' },
])('rejects a misdirected active lease %o', (override) => {
  const { socket, state } = connect()
  socket().emit(
    login[0],
    { ...initial.steps[1].message, ...override },
    ...login.slice(2)
  )
  expect(state()).toEqual({ status: 'invalidMessage' })
})

const i18n = createInstance()
beforeAll(async () => {
  await loadLiveImportClient()
  await i18n.init({
    lng: 'en',
    interpolation: appI18n.options.interpolation,
    resources: { en: { ui, page_settings, discNames_gen, wengineNames_gen } },
  })
})

function page(settings = true) {
  return (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <DatabaseProvider>
          <LiveImportProvider>
            {settings && <PageSettings />}
          </LiveImportProvider>
        </DatabaseProvider>
      </ThemeProvider>
    </I18nextProvider>
  )
}

it('updates linked equipment without broadcasting an unchanged Live status', () => {
  vi.stubGlobal('origin', 'http://localhost:4200')
  vi.stubGlobal('WebSocket', Fetcher)
  localStorage.setItem('zzzLiveImportEnabled', 'true')
  const db = activeDatabase()
  const input = login.at(-1) as LiveSnapshot
  const review = db.liveImport.preview(input, 'auto')
  if (typeof review === 'string') throw Error(review)
  expect(db.liveImport.apply(input, review)).toBe('applied')
  const { result } = renderHook(useLiveImport, {
    wrapper: ({ children }) => (
      <DatabaseProvider>
        <LiveImportProvider>{children}</LiveImportProvider>
      </DatabaseProvider>
    ),
  })
  act(() => Fetcher.sockets[0].emit(...login))
  const live = result.current
  expect(live.status).toBe('live')
  const writes = vi.spyOn(Storage.prototype, 'setItem')
  try {
    act(() =>
      Fetcher.sockets[0].emit(
        ...serverMessages(swap),
        ...serverMessages(upgrade)
      )
    )
    expect(writes).not.toHaveBeenCalledWith(
      'zzz_liveImport_ids',
      expect.anything()
    )
  } finally {
    writes.mockRestore()
  }
  expect(activeDatabase().chars.get('Anby')?.level).toBe(60)
  expect(result.current).toBe(live)
})

it('keeps a hidden lease holder syncing after a standby tab edits a lock', () => {
  const owner = settingsWithDatabase()
  act(() => Fetcher.sockets[0].emit(...login))
  click('Review inventory')
  click('Link and import')
  const standby = renderHook(useDatabaseContext, { wrapper: DatabaseProvider })
  const visibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden')
  try {
    const disc = owner.discs.values.at(-1)!
    act(() => {
      standby.result.current.database.discs.set(disc.id, { lock: !disc.lock })
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'zzz_databaseRevision' })
      )
    })
    act(() =>
      Fetcher.sockets[0].emit(
        ...serverMessages(swap),
        ...serverMessages(upgrade)
      )
    )
    const saved = activeDatabase()
    expect(saved.chars.get('Anby')?.level).toBe(60)
    expect(saved.discs.get(disc.id)?.lock).toBe(!disc.lock)
    expect(screen.getByRole('status').textContent).toContain('Live.')
  } finally {
    visibility.mockRestore()
  }
})

it('replays a delta received by a hidden owner while standby temporarily uses another slot', async () => {
  settingsWithDatabase()
  act(() => Fetcher.sockets[0].emit(...login))
  click('Review inventory')
  click('Link and import')
  const standby = renderHook(useDatabaseContext, { wrapper: DatabaseProvider })
  const visibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden')
  const switchTo = async (index: number) => {
    const { database, databases, setDatabase } = standby.result.current
    await act(async () => {
      expect(databases[index].swapStorage(database)).toBe(true)
      setDatabase(index, databases[index])
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'zzz_databaseRevision' })
      )
    })
  }
  try {
    await switchTo(1)
    act(() =>
      Fetcher.sockets[0].emit(
        ...serverMessages(swap),
        ...serverMessages(upgrade)
      )
    )
    expect(activeDatabase().chars.size).toBe(0)
    await switchTo(0)
    expect(activeDatabase().chars.get('Anby')?.level).toBe(60)
    expect(screen.getByRole('status').textContent).toContain('Live.')
  } finally {
    visibility.mockRestore()
  }
})

it('keeps the Live Import context stable through repeated statuses and parent renders', () => {
  vi.stubGlobal('origin', 'http://localhost:4200')
  vi.stubGlobal('WebSocket', Fetcher)
  localStorage.setItem('zzzLiveImportEnabled', 'true')
  const { result, rerender } = renderHook(useLiveImport, {
    wrapper: ({ children }) => (
      <DatabaseProvider>
        <LiveImportProvider>{children}</LiveImportProvider>
      </DatabaseProvider>
    ),
  })
  act(() => Fetcher.sockets[0].emit(...login.slice(0, 3)))
  const waiting = result.current
  expect(waiting.status).toBe('waitingForLogin')
  act(() => Fetcher.sockets[0].emit(login[2]))
  expect(result.current).toBe(waiting)
  rerender()
  expect(result.current).toBe(waiting)
})

it('Settings opts in per site, stays connected across navigation, remembers reload and cancels retries when off', () => {
  vi.stubGlobal('origin', 'http://localhost:4200')
  vi.stubGlobal('WebSocket', Fetcher)
  const view = render(page())
  const toggle = () => screen.getByLabelText<HTMLInputElement>('Live Import')
  expect(toggle().checked).toBe(false)
  expect(Fetcher.sockets).toHaveLength(0)
  fireEvent.click(toggle())
  expect(screen.getByRole('status').textContent).toContain('Connecting')
  view.rerender(page(false))
  act(() => Fetcher.sockets[0].emit(...login))
  view.rerender(page())
  expect(screen.getByRole('status').textContent).toContain('Review required')
  expect(Fetcher.sockets).toHaveLength(1)
  view.unmount()
  expect(Fetcher.sockets[0].closed).toBe(1000)
  const reload = render(page())
  expect(toggle().checked).toBe(true)
  vi.useFakeTimers()
  act(() => Fetcher.sockets[1].onclose?.({ code: 1006 }))
  expect(screen.getByRole('status').textContent).toContain('Disconnected')
  fireEvent.click(toggle())
  act(() => vi.advanceTimersByTime(60000))
  expect(Fetcher.sockets).toHaveLength(2)
  reload.unmount()
  render(page())
  expect(toggle().checked).toBe(false)
  expect(screen.getAllByText('Upload').length).toBeGreaterThan(0)
})

function activeDatabase() {
  const storage = new DBLocalStorage(localStorage, 'zzz')
  return new ZzzDatabase(storage.getDBIndex(), storage)
}

function settingsWithDatabase() {
  vi.stubGlobal('origin', 'http://localhost:4200')
  vi.stubGlobal('WebSocket', Fetcher)
  const { result } = renderHook(useDatabaseContext, {
    wrapper: ({ children }) => (
      <I18nextProvider i18n={i18n}>
        <ThemeProvider theme={theme}>
          <DatabaseProvider>
            <LiveImportProvider>
              <PageSettings />
              {children}
            </LiveImportProvider>
          </DatabaseProvider>
        </ThemeProvider>
      </I18nextProvider>
    ),
  })
  click('Live Import')
  return result.current.database
}

it('allows planning and saving on the linked slot and restores offline equipment edits before showing Live', () => {
  const db = settingsWithDatabase()
  act(() => Fetcher.sockets[0].emit(...login))
  click('Review inventory')
  click('Link and import')
  const disc = db.discs.values.find((item) => item.location)!
  act(() => {
    const config = db.optConfigs.new({})
    expect(
      db.optConfigs.newOrSetGeneratedBuildList(config, {
        buildDate: 12345,
        builds: [
          { value: 100, discIds: db.chars.get(disc.location)!.equippedDiscs },
        ],
      })
    ).toBe(true)
  })
  click('Live Import')
  act(() => {
    db.discs.set(disc.id, { location: '', lock: true })
  })
  expect(db.discs.get(disc.id)?.location).toBe('')
  click('Live Import')
  expect(screen.getByRole('status').textContent).toContain('Connecting')
  act(() => Fetcher.sockets[1].emit(...login))
  expect(screen.getByRole('status').textContent).toContain('Live.')
  const saved = activeDatabase()
  expect(saved.discs.get(disc.id)).toMatchObject({
    location: disc.location,
    lock: true,
  })
  expect(
    saved.generatedBuildList.values[0].builds[0].discIds[disc.slotKey]
  ).toBe(disc.id)
})

it('applies known flags at approval and on new rows, never from an unrelated Agent delta', () => {
  const db = settingsWithDatabase()
  const source = login.at(-1) as LiveSnapshot
  const disc = { ...source.discs[0], lock: true, trash: false }
  const engine = { ...source.wengines[0], lock: true }
  const initial = { ...source, discs: [disc], wengines: [engine] }
  const delta = {
    protocolVersion: 1,
    type: 'delta',
    runId: source.runId,
    captureSession: source.captureSession,
    account: source.account,
  }
  const agentChange = {
    agents: { upsert: [{ ...source.agents[1], potential: 3 }] },
  }
  const socket = Fetcher.sockets[0]
  act(() =>
    socket.emit(...login.slice(0, -1), initial, {
      ...delta,
      ...agentChange,
      baseSeq: 1,
      seq: 2,
    })
  )
  click('Review inventory')
  click('Link and import')
  expect(db.chars.get('Anby')?.potential).toBe(3)
  expect(db.discs.values[0].lock).toBe(true)
  expect(db.wengines.values[0].lock).toBe(true)
  act(() => {
    db.discs.set(db.discs.keys[0], { lock: false, trash: true })
    db.wengines.set(db.wengines.keys[0], { lock: false })
    socket.emit({ ...delta, ...agentChange, baseSeq: 2, seq: 3 })
  })
  expect(db.discs.values[0]).toMatchObject({ lock: false, trash: true })
  expect(db.wengines.values[0].lock).toBe(false)
  act(() =>
    socket.emit({
      ...delta,
      baseSeq: 3,
      seq: 4,
      discs: { upsert: [disc] },
      wengines: { upsert: [engine] },
    })
  )
  expect(db.discs.values[0]).toMatchObject({ lock: true, trash: false })
  expect(db.wengines.values[0].lock).toBe(true)
})

it('resumes only the approved login on reload and updates outside Settings', () => {
  const view = startImport()
  const status = () => screen.getByRole('status').textContent
  expect(status()).toContain('Review required')
  click('Review inventory')
  click('Link and import')
  view.unmount()
  expect(activeDatabase().liveImport.accountId).toBe('America:10000001')
  const reload = render(page(false))
  const socket = Fetcher.sockets[1]
  act(() =>
    socket.emit(...login, ...serverMessages(swap), ...serverMessages(upgrade))
  )
  expect(activeDatabase().chars.get('Anby')?.level).toBe(60)
  reload.rerender(page())
  expect(status()).toContain('Live.')
  act(() => socket.emit(...changed))
  expect(status()).toContain('Paused')
  expect(activeDatabase().discs.size).toBe(4)
  act(() =>
    socket.emit({
      ...stale,
      captureSession: 2,
      account: change.steps[0].message.account,
    })
  )
  expect(status()).toContain('Log in to ZZZ again')
  fireEvent.click(screen.getByLabelText('Live Import'))
  expect(socket.closed).toBe(1000)
})

it('explains a standby lease even when no other site currently holds it', () => {
  vi.stubGlobal('origin', 'http://localhost:4300')
  vi.stubGlobal('WebSocket', Fetcher)
  render(page())
  fireEvent.click(screen.getByLabelText('Live Import'))
  const hello = tabs.steps[4].message
  act(() => Fetcher.sockets[0].emit(hello, tabs.steps[5].message))
  expect(screen.getByRole('status').textContent).toContain(
    'http://localhost:4200'
  )
  act(() =>
    Fetcher.sockets[0].emit({
      type: 'lease',
      role: 'standby',
      runId: hello.runId,
      protocolVersion: 1,
    })
  )
  expect(screen.getByRole('status').textContent).toContain(
    'Waiting for this tab'
  )
})

function startImport() {
  vi.stubGlobal('origin', 'http://localhost:4200')
  vi.stubGlobal('WebSocket', Fetcher)
  const view = render(page())
  fireEvent.click(screen.getByLabelText('Live Import'))
  act(() => Fetcher.sockets[0].emit(...login))
  return view
}

function click(label: string) {
  fireEvent.click(screen.getByText(label))
}

function doesNotKnow(names: string) {
  return `Paused. This version of Zenless Optimizer doesn't know ${names} yet. Reload to check for an update.`
}

it('previews equipment-only changes, including displaced gear and unequips, before approval', () => {
  const db = activeDatabase()
  const source = login.at(-1) as LiveSnapshot
  for (const agent of source.agents) {
    const local = db.chars.validate(agent)!
    db.chars.set(local.key, local)
  }
  const disc = db.discs.new(
    db.discs.validate({
      ...source.discs[2],
      location: 'Nekomata',
      lock: false,
      trash: false,
    })!
  )
  const displaced = db.wengines.new(
    db.wengines.validate({
      ...source.wengines[0],
      location: 'Anby',
      lock: false,
    })!
  )
  startImport()
  click('Review inventory')
  const changes = screen.getByRole('list', { name: 'Equipment changes' })
  expect(
    within(changes).getByText(/Nekomata · Disc slot 4/).textContent
  ).toContain(`${disc}) → Empty`)
  expect(within(changes).getByText(/Anby · Disc slot 4/).textContent).toContain(
    `Empty → Shockstar Disco (${disc})`
  )
  expect(within(changes).getByText(/Anby · W-Engine/).textContent).toContain(
    `${displaced}) → Demara Battery Mark II (wengine:56)`
  )
  expect(activeDatabase().discs.get(disc)?.location).toBe('Nekomata')
  expect(activeDatabase().wengines.get(displaced)?.location).toBe('Anby')
})

it('reviews the verified account, active slot and changes before linking, with a reversible cancel', () => {
  startImport()
  click('Review inventory')
  expect(screen.getByText(/America:10000001/)).toBeTruthy()
  expect(screen.getByText(/Slot 1 · Database 1/)).toBeTruthy()
  for (const [label, count] of [
    ['Agents', '2'],
    ['Drive Discs', '4'],
    ['W-Engines', '4'],
  ]) {
    const line = screen.getByText(new RegExp(`^${label} ·`))
    expect(line.textContent).toContain(`${count} new`)
    expect(
      [...line.querySelectorAll('strong')].map((node) => node.textContent)
    ).toEqual([count, '0', '0'])
  }
  click('Cancel')
  expect(screen.queryByText('Link and import')).toBeNull()
  expect(screen.queryByText('Unlink')).toBeNull()
  expect(screen.getAllByText('0')).toHaveLength(12)
  click('Review inventory')
  click('Link and import')
  expect(screen.getByRole('status').textContent).toContain('Live.')
  expect(screen.getAllByText('4')).toHaveLength(2)
  expect(screen.getByText('2')).toBeTruthy()
})

it.each([
  ['a new inventory', ...serverMessages(swap)],
  ['a different login', ...changed],
  ['a slot switch'],
] as const)(
  'withdraws an open review after %s before accepting another approval',
  (reason, ...frames) => {
    startImport()
    click('Review inventory')
    const button = screen.getByText('Link and import')
    act(() => {
      if (reason === 'a slot switch')
        fireEvent.click(screen.getAllByText('Swap')[0])
      else Fetcher.sockets[0].emit(...frames)
      // The old button can still be on screen until React commits the change.
      fireEvent.click(button)
    })
    expect(screen.queryByText('Link and import')).toBeNull()
    expect(activeDatabase().liveImport.accountId).toBeUndefined()
    expect(activeDatabase().chars.size).toBe(0)
    expect(screen.getAllByText('0')).toHaveLength(12)
    click('Review inventory')
    click('Link and import')
    const db = activeDatabase()
    expect(db.dbIndex).toBe(reason === 'a slot switch' ? 2 : 1)
    expect(db.liveImport.accountId).toBe(
      reason === 'a different login' ? 'Europe:20000002' : 'America:10000001'
    )
  }
)

it('keeps the previous account link when an inactive unlink fails to save', async () => {
  const saved = new ZzzDatabase(2, new SandboxStorage())
  const input = login.at(-1) as LiveSnapshot
  const review = saved.liveImport.preview(input, 'auto')
  if (typeof review === 'string') throw Error(review)
  expect(saved.liveImport.apply(input, review)).toBe('applied')
  await saved.toExtraLocalDB()
  saved.liveImport.unlink()
  const write = Storage.prototype.setItem
  const writes = vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(function (this: Storage, key, value) {
      if (key === 'zzz_extraDatabase_2') throw Error('Storage full')
      write.call(this, key, value)
    })
  await expect(saved.toExtraLocalDB()).rejects.toThrow('Storage full')
  writes.mockRestore()
  const { result } = renderHook(useDatabaseContext, {
    wrapper: DatabaseProvider,
  })
  const account = () => getSlotSummary(result.current.databases, 1).accountId
  expect(account()).toBe(input.account.id)
  await saved.toExtraLocalDB()
  expect(account()).toBeUndefined()
})

it('pauses before linking if a legacy slot cannot be checked', () => {
  vi.stubGlobal('origin', 'http://localhost:4200')
  vi.stubGlobal('WebSocket', Fetcher)
  localStorage.setItem('zzzLiveImportEnabled', 'true')
  localStorage.setItem('zzz_extraDatabase_2', 'damaged')
  const { result } = renderHook(useLiveImport, {
    wrapper: ({ children }) => (
      <DatabaseProvider>
        <LiveImportProvider>{children}</LiveImportProvider>
      </DatabaseProvider>
    ),
  })
  act(() => Fetcher.sockets[0].emit(...login))
  expect(result.current).toMatchObject({ status: 'paused', problem: 'failed' })
  expect(localStorage.getItem('zzz_extraDatabase_2')).toBe('damaged')
})

it('migrates a legacy link once and keeps Settings accurate even with a stale display cache', async () => {
  vi.stubGlobal('origin', 'http://localhost:4200')
  vi.stubGlobal('WebSocket', Fetcher)
  localStorage.setItem('zzzLiveImportEnabled', 'true')
  const saved = new ZzzDatabase(2, new SandboxStorage())
  const input = login.at(-1) as LiveSnapshot
  const review = saved.liveImport.preview(input, 'auto')
  if (typeof review === 'string') throw Error(review)
  expect(saved.liveImport.apply(input, review)).toBe('applied')
  await saved.toExtraLocalDB()
  localStorage.removeItem('zzz_slotAccount_2')
  const summary = JSON.parse(
    localStorage.getItem('zzz_extraDatabaseSummary_2')!
  )
  delete summary.accountId
  localStorage.setItem('zzz_extraDatabaseSummary_2', JSON.stringify(summary))
  const reads = vi.spyOn(Storage.prototype, 'getItem')
  const { result } = renderHook(useDatabaseContext, {
    wrapper: ({ children }) => (
      <DatabaseProvider>
        <LiveImportProvider>{children}</LiveImportProvider>
      </DatabaseProvider>
    ),
  })
  expect(
    reads.mock.calls.filter(([key]) => key === 'zzz_extraDatabase_2')
  ).toHaveLength(1)
  act(() => Fetcher.sockets[0].emit(...login))
  const account = () => getSlotSummary(result.current.databases, 1).accountId
  expect(account()).toBe(input.account.id)
  expect(account()).toBe(input.account.id)
  expect(
    reads.mock.calls.filter(([key]) => key === 'zzz_extraDatabase_2')
  ).toHaveLength(1)
  reads.mockRestore()
})

it.each([false, true])(
  'locates the inactive account without reading any saved inventories (active linked %s)',
  async (linked) => {
    vi.stubGlobal('origin', 'http://localhost:4200')
    vi.stubGlobal('WebSocket', Fetcher)
    localStorage.setItem('zzzLiveImportEnabled', 'true')
    const input = login.at(-1) as LiveSnapshot
    for (const slot of [1, 2, 3, 4] as const) {
      const db =
        slot === 1
          ? activeDatabase()
          : new ZzzDatabase(slot, new SandboxStorage())
      if (slot === 4 || (slot === 1 && linked)) {
        const inventory =
          slot === 4
            ? input
            : {
                ...input,
                account: { ...input.account, id: 'America:1', uid: 1 },
              }
        const review = db.liveImport.preview(inventory, 'auto')
        if (typeof review === 'string') throw Error(review)
        expect(db.liveImport.apply(inventory, review)).toBe('applied')
      }
      await db.toExtraLocalDB()
    }
    // The display cache may be stale or missing.
    localStorage.setItem(
      'zzz_extraDatabaseSummary_2',
      localStorage.getItem('zzz_extraDatabaseSummary_4')!
    )
    localStorage.removeItem('zzz_extraDatabaseSummary_4')
    const reads = vi.spyOn(Storage.prototype, 'getItem')
    const { result } = renderHook(useLiveImport, {
      wrapper: ({ children }) => (
        <DatabaseProvider>
          <LiveImportProvider>{children}</LiveImportProvider>
        </DatabaseProvider>
      ),
    })
    act(() => Fetcher.sockets[0].emit(...login, ...serverMessages(swap)))
    expect(result.current).toMatchObject({ status: 'paused', linkedSlot: 4 })
    for (const slot of [2, 3, 4])
      expect(reads).not.toHaveBeenCalledWith(`zzz_extraDatabase_${slot}`)
    reads.mockRestore()
  }
)

it('pauses on a different slot even across reload and catches up only when the linked slot is active again', () => {
  const view = startImport()
  click('Review inventory')
  click('Link and import')
  fireEvent.click(screen.getAllByText('Swap')[0])
  expect(screen.getByRole('status').textContent).toContain('Switch to slot 1')
  expect(screen.queryByText('Review inventory')).toBeNull()
  view.unmount()
  render(page())
  act(() =>
    Fetcher.sockets[1].emit(
      ...login,
      ...serverMessages(swap),
      ...serverMessages(upgrade)
    )
  )
  expect(screen.getByRole('status').textContent).toContain('Switch to slot 1')
  expect(screen.queryByText('Review inventory')).toBeNull()
  expect(activeDatabase().chars.size).toBe(0)
  fireEvent.click(screen.getAllByText('Swap')[0])
  expect(screen.getByRole('status').textContent).toContain('Live.')
  expect(activeDatabase().chars.get('Anby')?.level).toBe(60)
})

it('requires explicit unlink to reassign a slot, keeping builds and disc identities even for reused Fetcher IDs', () => {
  const view = startImport()
  click('Review inventory')
  click('Link and import')
  view.unmount()
  const original = activeDatabase()
  const discIds = original.chars.get('Anby')!.equippedDiscs
  const buildId = original.generatedBuildList.new({
    buildDate: 12345,
    builds: [{ value: 100, discIds }],
  })
  render(page())
  const other = change.steps[2].message
  // The new account can reuse a remote ID that belonged to a different disc.
  act(() =>
    Fetcher.sockets[1].emit(...login.slice(0, 2), ...changed.slice(0, 2), {
      ...other,
      discs: [{ ...other.discs![0], id: 'disc:100' }],
    })
  )
  expect(screen.getByText(/Linked to America:10000001/)).toBeTruthy()
  expect(screen.queryByText('Review inventory')).toBeNull()
  click('Unlink')
  expect(activeDatabase().liveImport.accountId).toBeUndefined()
  expect(activeDatabase().exportZOOD()).toEqual(original.exportZOOD())
  click('Review inventory')
  click('Link and import')
  const reassigned = activeDatabase()
  expect(reassigned.liveImport.accountId).toBe('Europe:20000002')
  expect(reassigned.discs.size).toBe(5)
  expect(reassigned.generatedBuildList.get(buildId)).toEqual(
    original.generatedBuildList.get(buildId)
  )
})

it('can unlink an inactive slot, move the account and clear its new slot without silently relinking', async () => {
  const view = startImport()
  click('Review inventory')
  click('Link and import')
  fireEvent.click(screen.getAllByText('Swap')[0])
  click('Unlink')
  await screen.findByText('Review inventory')
  click('Review inventory')
  click('Link and import')
  expect(activeDatabase().dbIndex).toBe(2)
  expect(activeDatabase().liveImport.accountId).toBe('America:10000001')
  vi.stubGlobal('confirm', () => true)
  fireEvent.click(screen.getAllByText('Delete')[1])
  await waitFor(() =>
    expect(screen.getByRole('status').textContent).toContain('Review required')
  )
  expect(screen.queryByText('Unlink')).toBeNull()
  view.unmount()
  render(page())
  act(() => Fetcher.sockets[1].emit(...login))
  expect(activeDatabase().chars.size).toBe(0)
  expect(screen.getByText('Review inventory')).toBeTruthy()
  fireEvent.click(screen.getAllByText('Swap')[0])
  expect(activeDatabase().discs.size).toBe(4)
  expect(activeDatabase().liveImport.accountId).toBeUndefined()
})

it('can link automatically while keeping local-only gear', () => {
  const local = activeDatabase()
  const source = login.at(-1) as LiveSnapshot
  for (const wengine of source.wengines)
    local.wengines.new(local.wengines.validate({ ...wengine, lock: true })!)
  local.wengines.new(
    local.wengines.validate({
      ...source.wengines[1],
      location: '',
      lock: true,
    })!
  )
  startImport()
  click('Mirror game gear')
  click('Link and sync')
  expect(screen.getByRole('status').textContent).toContain('Live.')
  expect(activeDatabase().wengines.size).toBe(source.wengines.length + 1)
  expect(activeDatabase().liveImport.hasBackup).toBe(false)
  act(() =>
    Fetcher.sockets[0].emit(...serverMessages(swap), ...serverMessages(upgrade))
  )
  expect(screen.getByRole('status').textContent).toContain('Live.')
  expect(screen.queryByText('Review inventory')).toBeNull()
})

it('offers a pre-sync backup when mirroring a slot with extra gear', () => {
  const local = activeDatabase()
  const source = login.at(-1) as LiveSnapshot
  for (let i = 0; i < 8; i++)
    local.wengines.new(
      local.wengines.validate({
        ...source.wengines[1],
        location: '',
        lock: false,
      })!
    )
  startImport()
  click('Back up, link and mirror')
  expect(activeDatabase().wengines.size).toBe(source.wengines.length)
  expect(screen.getByText('Download pre-sync backup')).toBeTruthy()
  act(() =>
    Fetcher.sockets[0].emit(...serverMessages(swap), ...serverMessages(upgrade))
  )
  expect(activeDatabase().wengines.values).toContainEqual(
    expect.objectContaining({
      key: 'DemaraBatteryMarkII',
      phase: 3,
      level: 60,
      location: 'Nekomata',
    })
  )
  expect(screen.getByRole('status').textContent).toContain('Live.')
  expect(screen.queryByText('Review inventory')).toBeNull()
  expect(
    JSON.parse(activeDatabase().liveImport.backupJSON()!).wengines
  ).toHaveLength(8)
})

it('distinguishes lookalikes by gear details, local ID and flags and requires one choice per copy', () => {
  const local = activeDatabase()
  const source = login.at(-1) as LiveSnapshot
  const disc = local.discs.validate({
    ...source.discs[0],
    location: '',
    lock: true,
    trash: false,
  })!
  const locked = local.discs.new(disc)
  const trash = local.discs.new({ ...disc, lock: false, trash: true })
  const engine = local.wengines.new(
    local.wengines.validate({
      ...source.wengines[1],
      location: '',
      lock: true,
    })!
  )
  startImport()
  click('Review inventory')
  const approve = () =>
    screen.getByRole<HTMLButtonElement>('button', { name: 'Link and import' })
  expect(approve().disabled).toBe(true)
  function choices(name: RegExp) {
    return within(screen.getByRole('radiogroup', { name }))
  }
  const first = choices(
    /Woodpecker Electro.*slot 1.*Lv. 15.*Nekomata.*disc:100/i
  )
  expect(first.getByText(/Marked as trash/i).textContent).toContain(trash)
  const pick = first.getByRole('radio', { name: /Locked/ })
  expect(first.getByText(/Locked/).textContent).toContain(locked)
  fireEvent.click(pick)
  expect(
    choices(/disc:101/).getByRole<HTMLInputElement>('radio', { name: /Locked/ })
      .disabled
  ).toBe(true)
  fireEvent.click(
    choices(/disc:101/).getByRole('radio', { name: /Marked as trash/ })
  )
  fireEvent.click(
    choices(/Demara Battery Mark II.*phase 2.*wengine:56/i).getByRole('radio', {
      name: /Locked/,
    })
  )
  expect(approve().disabled).toBe(true)
  fireEvent.click(
    choices(/wengine:57/).getByRole('radio', { name: 'Add a separate copy' })
  )
  fireEvent.click(approve())
  const db = activeDatabase()
  expect(db.discs.get(locked)).toMatchObject({
    lock: true,
    location: 'Nekomata',
  })
  expect(db.discs.get(trash)).toMatchObject({ trash: true, location: '' })
  expect(db.wengines.get(engine)).toMatchObject({
    lock: true,
    location: 'Anby',
  })
  expect(db.wengines.size).toBe(4)
})

it('can keep all remaining lookalikes separate after unlink without losing a manual choice', () => {
  const view = startImport()
  click('Review inventory')
  click('Link and import')
  click('Unlink')
  view.unmount()
  render(page())
  act(() => Fetcher.sockets[1].emit(...login))
  click('Review inventory')
  const group = screen.getByRole('radiogroup', { name: /disc:102/ })
  fireEvent.click(within(group).getByRole('radio', { name: /zzz_disc_2/ }))
  click('Add remaining items as separate copies')
  click('Link and import')
  expect(activeDatabase().discs.size).toBe(7)
  expect(activeDatabase().wengines.size).toBe(8)
})

it('withdraws approval for an unverifiable login and points to manual upload after turning off', () => {
  startImport()
  click('Review inventory')
  act(() =>
    Fetcher.sockets[0].emit(
      {
        ...change.steps[0].message,
        state: 'unverifiable_account',
        account: {
          status: 'unverifiable',
          reason: 'missing_account_uid',
          message: 'Missing UID',
        },
      },
      ...changed
    )
  )
  expect(screen.queryByText('Link and import')).toBeNull()
  expect(screen.getByRole('status').textContent).toContain('could not verify')
  expect(screen.getByRole('status').textContent).toContain(
    'turn off Live Import'
  )
  click('Live Import')
  expect(screen.getByRole('status').textContent).toContain('upload a JSON file')
  expect(screen.getAllByText('Upload')).toHaveLength(4)
  expect(activeDatabase().liveImport.accountId).toBeUndefined()
  expect(activeDatabase().discs.size).toBe(0)
})

it('does not resume deltas on top of a rejected snapshot with the same saved cursor', () => {
  const view = startImport()
  click('Review inventory')
  click('Link and import')
  view.unmount()
  const original = login.at(-1) as LiveSnapshot
  const before = activeDatabase().exportZOOD()
  render(page())
  act(() =>
    Fetcher.sockets[1].emit(
      ...login.slice(0, -1),
      {
        ...original,
        discs: [
          { ...original.discs[0], setKey: 'UnknownSet' },
          ...original.discs.slice(1),
        ],
      },
      {
        protocolVersion: 1,
        type: 'delta',
        runId: original.runId,
        captureSession: original.captureSession,
        account: original.account,
        baseSeq: 1,
        seq: 2,
        wengines: { remove: ['wengine:57'] },
      }
    )
  )
  expect(screen.getByRole('status').textContent).toBe(
    doesNotKnow('Unknown Set')
  )
  expect(activeDatabase().exportZOOD()).toEqual(before)
})

it('rejects unknown catalog rows in deltas without closing a valid Fetcher session', () => {
  startImport()
  click('Review inventory')
  click('Link and import')
  const original = login.at(-1) as LiveSnapshot
  const delta = {
    protocolVersion: 1,
    type: 'delta',
    runId: original.runId,
    captureSession: original.captureSession,
    account: original.account,
    baseSeq: 1,
    seq: 2,
    discs: { upsert: [{ ...original.discs[0], setKey: 'UnknownSet' }] },
  }
  const before = activeDatabase().exportZOOD()
  act(() => Fetcher.sockets[0].emit(delta))
  expect(screen.getByRole('status').textContent).toBe(
    doesNotKnow('Unknown Set')
  )
  expect(activeDatabase().exportZOOD()).toEqual(before)
  act(() =>
    Fetcher.sockets[0].emit({
      ...delta,
      baseSeq: 2,
      seq: 3,
      discs: { upsert: [original.discs[0]] },
    })
  )
  expect(screen.getByRole('status').textContent).toContain('Live.')
})

it('keeps the existing link and asks for compatible data instead of reassignment if the catalog rejects an update', () => {
  startImport()
  click('Review inventory')
  click('Link and import')
  const before = activeDatabase().exportZOOD()
  const original = login.at(-1) as LiveSnapshot
  act(() =>
    Fetcher.sockets[0].emit({
      ...original,
      seq: 2,
      discs: [{ ...original.discs[0], setKey: 'UnknownSet' }],
    })
  )
  expect(screen.getByRole('status').textContent).toBe(
    doesNotKnow('Unknown Set')
  )
  expect(activeDatabase().exportZOOD()).toEqual(before)
  expect(activeDatabase().liveImport.accountId).toBe('America:10000001')
})

const inventory = login.at(-1) as LiveSnapshot
const [nekomata] = inventory.agents
const unknownAgent = { ...nekomata, id: 'MadeUpAgent12', key: 'MadeUpAgent12' }
const unknownEngine = { ...inventory.wengines[0], key: 'MadeUpEngineMarkIV' }
const unknownDisc = { ...inventory.discs[0], setKey: 'MadeUpDiscSet' }

function linkInventory() {
  const view = startImport()
  click('Review inventory')
  click('Link and import')
  return view
}
function send(changes: Partial<LiveSnapshot>, seq = 2) {
  act(() => Fetcher.sockets[0].emit({ ...inventory, ...changes, seq }))
}
function update(changes: object, seq = 2) {
  const { runId, captureSession, account } = inventory
  act(() =>
    Fetcher.sockets[0].emit({
      protocolVersion: 1,
      type: 'delta',
      runId,
      captureSession,
      account,
      baseSeq: seq - 1,
      seq,
      ...changes,
    })
  )
}

describe('with items that this version does not know', () => {
  it.each([
    [
      'Agent',
      { agents: [...inventory.agents, unknownAgent] },
      'Made Up Agent 12',
    ],
    [
      'W-Engine',
      { wengines: [unknownEngine, ...inventory.wengines.slice(1)] },
      'Made Up Engine Mark IV',
    ],
    [
      'disc set',
      { discs: [unknownDisc, ...inventory.discs.slice(1)] },
      'Made Up Disc Set',
    ],
  ])(
    'names an unknown %s in a complete inventory, stores nothing and resumes later',
    (_, changes, name) => {
      linkInventory()
      const before = activeDatabase().exportZOOD()
      send(changes)
      expect(screen.getByRole('status').textContent).toBe(doesNotKnow(name))
      expect(activeDatabase().exportZOOD()).toEqual(before)
      expect(activeDatabase().liveImport.accountId).toBe('America:10000001')

      send({ discs: inventory.discs.slice(1) }, 3)
      expect(screen.getByRole('status').textContent).toContain('Live.')
      expect(activeDatabase().liveImport.accountId).toBe('America:10000001')
    }
  )

  it.each([
    ['Agent', { agents: { upsert: [unknownAgent] } }, 'Made Up Agent 12'],
    [
      'W-Engine',
      {
        wengines: {
          upsert: [{ ...unknownEngine, id: 'wengine:900', location: '' }],
        },
      },
      'Made Up Engine Mark IV',
    ],
    [
      'disc set',
      { discs: { upsert: [{ ...unknownDisc, id: 'disc:900', location: '' }] } },
      'Made Up Disc Set',
    ],
  ])(
    'names an unknown %s in a single update, stores nothing and resumes later',
    (_, changes, name) => {
      linkInventory()
      const before = activeDatabase().exportZOOD()
      update(changes)
      expect(screen.getByRole('status').textContent).toBe(doesNotKnow(name))
      expect(activeDatabase().exportZOOD()).toEqual(before)
      expect(activeDatabase().liveImport.accountId).toBe('America:10000001')

      send({ discs: inventory.discs.slice(1) }, 3)
      expect(screen.getByRole('status').textContent).toContain('Live.')
      expect(activeDatabase().liveImport.accountId).toBe('America:10000001')
    }
  )

  it.each(['Review inventory', 'Back up, link and mirror'])(
    'names them when the player chooses "%s" on an unlinked slot',
    (button) => {
      startImport()
      send({
        agents: [...inventory.agents, unknownAgent],
        wengines: [unknownEngine],
        discs: [unknownDisc],
      })
      click(button)
      expect(screen.getByRole('alert').textContent).toBe(
        doesNotKnow(
          'Made Up Agent 12, Made Up Engine Mark IV, Made Up Disc Set'
        )
      )
      expect(screen.queryByText('Link and import')).toBeNull()
      expect(activeDatabase().liveImport.accountId).toBeUndefined()
      expect(activeDatabase().discs.size).toBe(0)

      send({}, 3)
      expect(screen.queryByRole('alert')).toBeNull()
      click(button)
      if (button === 'Review inventory') click('Link and import')
      expect(screen.getByRole('status').textContent).toContain('Live.')
    }
  )

  it('stops blaming them on an unlinked slot when a later inventory is broken', () => {
    startImport()
    const agents = [...inventory.agents, unknownAgent]
    send({ agents })
    click('Review inventory')
    expect(screen.getByRole('alert').textContent).toBe(
      doesNotKnow('Made Up Agent 12')
    )
    send(
      { agents: [...agents.slice(1), { ...nekomata, specialty: 'stun' }] },
      3
    )
    expect(screen.getByRole('alert').textContent).toContain('invalid data')
    send({}, 4)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('replaces an invalid data alert with unknown items when a later inventory has them', () => {
    startImport()
    send({
      agents: [
        { ...nekomata, specialty: 'stun' },
        ...inventory.agents.slice(1),
      ],
    })
    click('Review inventory')
    expect(screen.getByRole('alert').textContent).toContain('invalid data')

    send({ agents: [...inventory.agents, unknownAgent] }, 3)
    expect(screen.getByRole('alert').textContent).toBe(
      doesNotKnow('Made Up Agent 12')
    )

    send({}, 4)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  describe.each([
    ['a malformed Agent', { ...nekomata, unexpected: true }, 'status'],
    ['a wrong specialty', { ...nekomata, specialty: 'stun' }, 'alert'],
  ] as const)('and with %s', (_, broken, unlinkedRole) => {
    const invalidData =
      'Paused. ZZZ-Fetcher sent invalid data. Check for updates, then turn Live Import off and on.'
    const agents = [
      unknownAgent,
      broken,
      ...inventory.agents.slice(1),
    ] as LiveSnapshot['agents']

    it.each([
      ['a complete inventory', () => send({ agents })],
      [
        'a single update',
        () => update({ agents: { upsert: [unknownAgent, broken] } }),
      ],
    ])('calls %s invalid', (_, receive) => {
      linkInventory()
      const before = activeDatabase().exportZOOD()
      receive()
      expect(screen.getByRole('status').textContent).toBe(invalidData)
      expect(activeDatabase().exportZOOD()).toEqual(before)
      expect(activeDatabase().liveImport.accountId).toBe('America:10000001')
    })

    it('calls the inventory for an unlinked slot invalid', () => {
      startImport()
      send({ agents })
      // Malformed data never reaches the review.
      if (unlinkedRole === 'alert') click('Review inventory')
      expect(screen.getByRole(unlinkedRole).textContent).toBe(invalidData)
      expect(activeDatabase().liveImport.accountId).toBeUndefined()
      expect(activeDatabase().chars.size).toBe(0)
    })
  })

  it('lists each of them once, whatever refers to them', () => {
    linkInventory()
    send({
      agents: [...inventory.agents, unknownAgent],
      wengines: [
        { ...unknownEngine, id: 'wengine:901', location: 'MadeUpAgent12' },
        { ...unknownEngine, id: 'wengine:902', location: '' },
      ],
      discs: ['1', '2', '3'].map((slotKey, i) => ({
        ...unknownDisc,
        id: `disc:90${i}`,
        slotKey: slotKey as '1' | '2' | '3',
        mainStatKey: (['hp', 'atk', 'def'] as const)[i],
        substats: [
          { key: 'crit_', upgrades: 2 },
          { key: 'atk_', upgrades: 1 },
          { key: 'pen', upgrades: 2 },
          { key: 'def_', upgrades: 3 },
        ],
        location: 'MadeUpAgent12',
      })),
    })
    expect(screen.getByRole('status').textContent).toBe(
      doesNotKnow('Made Up Agent 12, Made Up Engine Mark IV, Made Up Disc Set')
    )
  })

  it('shortens a long list and a long name', () => {
    linkInventory()
    const keys = [
      `MadeUp${'x'.repeat(5000)}`,
      ...['Two', 'Three', 'Four', 'Five', 'Six', 'Seven'].map(
        (n) => `MadeUp${n}`
      ),
    ]
    send({
      wengines: keys.map((key, i) => ({
        ...unknownEngine,
        id: `wengine:${900 + i}`,
        key,
        location: '',
      })),
    })
    expect(screen.getByRole('status').textContent).toBe(
      doesNotKnow(
        `Made Up${'x'.repeat(33)}…, Made Up Two, Made Up Three, Made Up Four, Made Up Five and 2 more`
      )
    )
  })

  it.each([
    ['markup', '<b>Bold</b> $&'],
    ['a translation key', '$t(count.chars)'],
    ['a placeholder', 'A{{x}}B {{more}}'],
    ['repeated placeholders', '{{names}}{{names}}{{names}}{{names}}'],
  ])('shows a name with %s as plain text', (_, key) => {
    linkInventory()
    send({ discs: [{ ...unknownDisc, setKey: key }] })
    const status = screen.getByRole('status')
    expect(status.textContent).toBe(doesNotKnow(key))
    expect(status.children).toHaveLength(0)

    // A long list uses another text.
    const keys = [key, 'Bb', 'Cc', 'Dd', 'Ee', 'Ff']
    send(
      {
        discs: keys.map((setKey, i) => ({
          ...unknownDisc,
          id: `disc:${900 + i}`,
          setKey,
          location: '',
        })),
      },
      3
    )
    expect(status.textContent).toBe(
      doesNotKnow(`${key}, Bb, Cc, Dd, Ee and 1 more`)
    )
  })
})

it.each(['Review inventory', 'Back up, link and mirror'])(
  'clears an invalid data alert from "%s" when a valid inventory arrives',
  (button) => {
    startImport()
    const broken = [
      { ...nekomata, specialty: 'stun' as const },
      ...inventory.agents.slice(1),
    ]
    send({ agents: broken })
    click(button)
    expect(screen.getByRole('alert').textContent).toContain('invalid data')

    send({}, 3)
    expect(screen.queryByRole('alert')).toBeNull()
    click(button)
    if (button === 'Review inventory') click('Link and import')
    expect(screen.getByRole('status').textContent).toContain('Live.')
  }
)

it('keeps a storage failure alert when a newer valid inventory arrives', () => {
  startImport()
  const write = Storage.prototype.setItem
  const writes = vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(function (this: Storage, key, value) {
      if (key.startsWith('zzzLiveImportBackup_')) throw Error('Storage full')
      write.call(this, key, value)
    })
  try {
    click('Back up, link and mirror')
  } finally {
    writes.mockRestore()
  }
  expect(screen.getByRole('alert').textContent).toContain(
    'Could not save this inventory'
  )

  send({}, 3)
  expect(screen.getByRole('alert').textContent).toContain(
    'Could not save this inventory'
  )
  click('Back up, link and mirror')
  expect(screen.getByRole('status').textContent).toContain('Live.')
})

it('protects linked inventory and progression before storage events, including queued saves and deletes, but accepts flags', () => {
  const view = startImport()
  click('Review inventory')
  click('Link and import')
  click('Live Import')
  view.unmount()
  const { result } = renderHook(useDatabaseContext, {
    wrapper: ({ children }) => (
      <DatabaseProvider>
        <LiveImportProvider>{children}</LiveImportProvider>
      </DatabaseProvider>
    ),
  })
  const { database: db } = result.current
  const disc = db.discs.values.find((d) => d.location)!
  const engine = db.wengines.values.find((w) => w.location)!
  const char = db.chars.get(disc.location)!
  const before = db.exportZOOD()
  localStorage.setItem('zzzLiveImportEnabled', 'true')
  expect(db.discs.set(disc.id, { location: '' })).toBe(false)
  expect(db.wengines.set(engine.id, { location: '' })).toBe(false)
  expect(db.chars.set(char.key, { level: 1 })).toBe(false)
  db.chars.remove(char.key)
  db.discs.remove(disc.id)
  db.wengines.remove(engine.id)
  db.discs.new(disc)
  db.wengines.new(engine)
  expect(activeDatabase().exportZOOD()).toEqual(before)
  expect(db.discs.set(disc.id, { trash: true })).toBe(true)
  expect(db.wengines.set(engine.id, { lock: true })).toBe(true)
  expect(activeDatabase().discs.get(disc.id)?.trash).toBe(true)
  expect(activeDatabase().wengines.get(engine.id)?.lock).toBe(true)
  localStorage.removeItem('zzzLiveImportEnabled')
  expect(db.discs.set(disc.id, { location: '' })).toBe(true)
  expect(activeDatabase().discs.get(disc.id)?.location).toBe('')
})

it('withdraws a pending manual import when another tab enables the linked slot and restores upload when off', async () => {
  startImport()
  click('Review inventory')
  click('Link and import')
  click('Live Import')
  const before = activeDatabase().exportZOOD()
  fireEvent.click(screen.getAllByText('Upload')[0])
  fireEvent.change(await screen.findByRole('textbox'), {
    target: {
      value: JSON.stringify({ ...before, discs: before.discs?.slice(1) }),
    },
  })
  const confirm = screen.getByText('Update Database')
  await waitFor(() => expect(confirm.closest('button')?.disabled).toBe(false))
  // Storage is shared before the browser delivers the storage event.
  localStorage.setItem('zzzLiveImportEnabled', 'true')
  fireEvent.click(confirm)
  expect(activeDatabase().exportZOOD()).toEqual(before)
  act(() =>
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'zzzLiveImportEnabled' })
    )
  )
  expect(screen.queryByText('Update Database')).toBeNull()
  const uploads = () => screen.getAllByText('Upload')
  expect(uploads()[0].getAttribute('aria-disabled')).toBe('true')
  expect(uploads()[1].getAttribute('aria-disabled')).not.toBe('true')
  expect(screen.getByText(/turn off Live Import in Settings/i)).toBeTruthy()
  click('Live Import')
  fireEvent.click(uploads()[0])
  expect(screen.getByText('Database Upload')).toBeTruthy()
})

it('ignores a queued update as soon as the player turns Live Import off', () => {
  startImport()
  click('Review inventory')
  click('Link and import')
  const before = activeDatabase().exportZOOD()
  act(() => {
    fireEvent.click(screen.getByLabelText('Live Import'))
    Fetcher.sockets[0].emit(...serverMessages(swap))
  })
  expect(activeDatabase().exportZOOD()).toEqual(before)
  expect(activeDatabase().liveImport.accountId).toBe('America:10000001')
})

it('leaves other slots untouched when a player reviews and cancels in a named slot', () => {
  const local = new ZzzDatabase(4, new DBLocalStorage(localStorage, 'zzz'))
  local.dbMeta.set({ name: 'Second login' })
  startImport()
  click('Review inventory')
  expect(screen.getByText(/Slot 4 · Second login/)).toBeTruthy()
  click('Cancel')
  expect(activeDatabase().exportZOOD()).toEqual(local.exportZOOD())
  for (const slot of [1, 2, 3])
    expect(localStorage.getItem(`zzz_extraDatabase_${slot}`)).toBeNull()
})

describe('in a tab that is older than the saved data', () => {
  /** Opens a linked tab with its own copy of every module, as in a browser. */
  async function openLiveTab() {
    vi.stubGlobal('origin', 'http://localhost:4200')
    vi.stubGlobal('WebSocket', Fetcher)
    localStorage.setItem('zzzLiveImportEnabled', 'true')
    const db = activeDatabase()
    const input = login.at(-1) as LiveSnapshot
    const review = db.liveImport.preview(input, 'auto')
    if (typeof review === 'string') throw Error(review)
    expect(db.liveImport.apply(input, review)).toBe('applied')
    vi.resetModules()
    const tab = await import('@genshin-optimizer/zzz/db-ui')
    await tab.loadLiveImportClient()
    const { result } = renderHook(
      () => ({ ...tab.useLiveImport(), outdated: tab.useOutdated() }),
      {
        wrapper: ({ children }) => (
          <tab.DatabaseProvider>
            <tab.LiveImportProvider>{children}</tab.LiveImportProvider>
          </tab.DatabaseProvider>
        ),
      }
    )
    act(() => Fetcher.sockets[0].emit(...login))
    expect(result.current.status).toBe('live')
    return result
  }

  it.each<[string, () => unknown]>([
    [
      'the other tab reports the update',
      () =>
        window.dispatchEvent(
          new StorageEvent('storage', { key: 'zzz_db_ver' })
        ),
    ],
    [
      'the next change arrives',
      () => Fetcher.sockets[0].emit(...serverMessages(swap)),
    ],
    [
      'the connection drops',
      () => {
        Fetcher.sockets[0].onclose?.({ code: 1006 })
        return vi.advanceTimersByTimeAsync(5000)
      },
    ],
  ])('leaves Live Import to the newer tab when %s', async (_, hear) => {
    const result = await openLiveTab()
    vi.useFakeTimers()
    localStorage.setItem('zzz_db_ver', '10')
    const before = { ...localStorage }
    await act(async () => {
      await hear()
    })
    expect(result.current.outdated).toBe(true)
    expect(result.current.status).toBe('outdatedTab')
    await act(() => vi.advanceTimersByTimeAsync(60_000))
    expect(Fetcher.sockets).toHaveLength(1)
    // Late frames of the closed connection are ignored as well.
    act(() => Fetcher.sockets[0].emit(...serverMessages(upgrade)))
    act(() => result.current.setEnabled(false))
    expect(result.current.enabled).toBe(true)
    expect({ ...localStorage }).toEqual(before)
  })

  it('closes its connection', async () => {
    await openLiveTab()
    localStorage.setItem('zzz_db_ver', '10')
    await act(async () => {
      Fetcher.sockets[0].emit(...serverMessages(swap))
    })
    expect(Fetcher.sockets[0].closed).toBe(1000)
  })
})
