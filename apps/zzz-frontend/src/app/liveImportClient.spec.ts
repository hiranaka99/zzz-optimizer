import initial from '@genshin-optimizer/zzz/db/liveImport/examples/01-initial-connection.json'
import late from '@genshin-optimizer/zzz/db/liveImport/examples/02-late-connection.json'
import swap from '@genshin-optimizer/zzz/db/liveImport/examples/03-equipment-swap-and-unequip.json'
import upgrade from '@genshin-optimizer/zzz/db/liveImport/examples/04-upgrade-and-progression.json'
import removal from '@genshin-optimizer/zzz/db/liveImport/examples/05-confirmed-removal.json'
import gap from '@genshin-optimizer/zzz/db/liveImport/examples/06-interrupted-capture-and-resync.json'
import change from '@genshin-optimizer/zzz/db/liveImport/examples/07-new-login-and-account-switch.json'
import tabs from '@genshin-optimizer/zzz/db/liveImport/examples/08-competing-tabs-and-handover.json'
import invalid from '@genshin-optimizer/zzz/db/liveImport/examples/09-invalid-messages.json'
import account from '@genshin-optimizer/zzz/db/liveImport/examples/10-account-data.json'
import {
  connectLiveImport,
  type LiveImportState,
  type ReceivedAccountData,
} from '@genshin-optimizer/zzz/db-ui'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  Fetcher,
  login,
  serverMessages,
  stubFetcher,
} from './liveImportFetcher'

beforeEach(stubFetcher)

function connect(origin = 'http://localhost:4200') {
  let state: LiveImportState
  const index = Fetcher.sockets.length
  const received: ReceivedAccountData[] = []
  const stop = connectLiveImport(
    origin,
    (next) => {
      state = next
    },
    undefined,
    (data) => received.push(data)
  )
  return {
    state: () => state,
    stop,
    socket: () => Fetcher.sockets[index],
    received,
  }
}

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

describe('account data', () => {
  const [hello, request, lease, status, full, update] = account.steps.map(
    (step) => step.message
  )
  const otherAccount = change.steps[1].message.account

  it('asks for it only if ZZZ-Fetcher offers it, on each connection', () => {
    vi.useFakeTimers()
    const { socket, stop } = connect()
    socket().emit(...login)
    expect(socket().sent).toEqual([])
    socket().onclose?.({ code: 1001 })
    vi.advanceTimersByTime(3000)
    Fetcher.sockets[1].emit(hello)
    expect(Fetcher.sockets[1].sent).toEqual([request])
    stop()
  })

  it('keeps the parts that an update leaves out, before the gear is complete', () => {
    const { socket, state, received } = connect()
    socket().emit(hello, lease, status, full, update)
    expect(state()).toEqual({ status: 'waitingForInventory' })
    expect(received).toHaveLength(2)
    expect(received[1]).toEqual({
      accountId: 'America:10000001',
      data: {
        ...full.data,
        ...update.data,
      },
    })
    expect(received[1].data).toHaveProperty('pullHistory')
  })

  it('starts over with a new login and ignores the old one', () => {
    const { socket, received } = connect()
    const next = { captureSession: 2, account: otherAccount }
    socket().emit(hello, lease, status, full)
    socket().emit({ ...status, ...next }, full, { ...update, ...next })
    expect(received).toHaveLength(2)
    expect(received[1]).toEqual({
      accountId: 'Europe:20000002',
      data: update.data,
    })
  })

  it('stops at data of another account, but never at unreadable parts', () => {
    const { socket, state, received } = connect()
    socket().emit(hello, lease, status, {
      ...update,
      data: { version: 2, items: 'later' },
    })
    expect(received).toHaveLength(1)
    expect(socket().closed).toBeUndefined()
    socket().emit({ ...full, account: otherAccount })
    expect(received).toHaveLength(1)
    expect(state()).toEqual({ status: 'invalidMessage' })
  })
})
