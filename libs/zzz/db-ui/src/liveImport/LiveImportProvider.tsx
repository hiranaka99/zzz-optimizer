import { shallowCompareObj } from '@genshin-optimizer/common/util'
import {
  isOutdated,
  type LiveImportPreview,
  loadLiveImport,
  slotAccount,
  type ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react'
import { useDatabaseContext } from '../context'
import { useOutdated } from '../hooks'
import type { LiveImportState, ReceivedAccountData } from './client'
import { isLiveImportOrigin } from './origin'
import type { LiveDelta } from './wire'

let client: typeof import('./client.js') | undefined
export async function loadLiveImportClient() {
  const [module] = await Promise.all([import('./client.js'), loadLiveImport()])
  client = module
}

// localStorage is origin-scoped. Keep the opt-in outside slot data and backups.
const preference = 'zzzLiveImportEnabled'
type ImportState = LiveImportState & {
  // While live, only the verified account is displayed. The latest full
  // inventory stays in the socket state for catch-up after a slot switch.
  liveAccountId?: string
  linkedSlot?: number
  problem?: 'failed' | 'stale' | 'unknownItems'
  /** The keys that this version doesn't know, as they arrived. */
  unknownItems?: string[]
}
function refused(
  result: 'invalid' | 'unknown',
  { liveImport }: ZzzDatabase,
  { snapshot }: LiveImportState
): ImportState {
  if (result === 'invalid') return { status: 'invalidMessage' }
  return {
    status: 'paused',
    problem: 'unknownItems',
    unknownItems: snapshot && liveImport.unknownItems(snapshot),
  }
}
/** Why a review can't go on, for a result other than a plan or "applied". */
export function reviewError(result: string) {
  if (result === 'invalid') return 'invalidMessage'
  if (result === 'unknown') return 'unknownItems'
  return result === 'failed' ? 'failed' : 'changed'
}
export type ReviewError = ReturnType<typeof reviewError>
type LiveImportContextValue = ImportState & {
  enabled: boolean
  setEnabled: (enabled: boolean) => void
  confirm: (review: LiveImportPreview) => 'applied' | ReviewError
}
const LiveImportContext = createContext<LiveImportContextValue | null>(null)
// Inventory rows only need to rerender when the lock changes, not for each
// snapshot or connection status update.
const InventoryAccess = createContext<'off' | 'unlinked' | 'linked'>('off')

// At commit time read the preference directly. Another tab can have toggled
// it before this document receives the corresponding storage event.
function isLiveImportEnabled() {
  return (
    isLiveImportOrigin(window.origin) &&
    localStorage.getItem(preference) === 'true'
  )
}

export function useInventoryLocked(slot?: { accountId?: string }) {
  const access = useContext(InventoryAccess)
  return slot ? access !== 'off' && !!slot.accountId : access === 'linked'
}

export function useLiveImport() {
  const context = useContext(LiveImportContext)
  if (!context) throw new Error('Missing LiveImportProvider')
  return context
}

export function LiveImportProvider({ children }: { children: ReactNode }) {
  const supported = isLiveImportOrigin(window.origin)
  const { database, databases, setBackgroundSync } = useDatabaseContext()
  const [enabled, setEnabled] = useState(isLiveImportEnabled)
  // The setting is shared with the newer tab, so leave it as it is.
  const outdated = useOutdated()
  const connected = enabled && !outdated
  const [ready, setReady] = useState(!!client)
  const [state, setState] = useReducer(
    (previous: ImportState, next: ImportState) =>
      shallowCompareObj(previous, next) ? previous : next,
    { status: 'connecting' }
  )
  const latest = useRef<() => LiveImportState>(() => state)
  // Only the lease holder gets inventory frames. Keep following revisions
  // while it has a snapshot, including while waiting for a slot swap back.
  const following =
    connected &&
    (state.status === 'live' ||
      state.status === 'paused' ||
      state.status === 'reviewRequired')
  useLayoutEffect(() => {
    if (!following) return
    setBackgroundSync(true)
    return () => setBackgroundSync(false)
  }, [following, setBackgroundSync])
  // A restored cursor alone cannot vouch for a rejected or missing snapshot
  // on this connection. Only advance a database that accepted its base.
  const synced = useRef<typeof database | undefined>(undefined)
  useLayoutEffect(() => {
    database.liveImportEnabled = isLiveImportEnabled
  }, [database])

  useEffect(() => {
    if (!supported) return
    function sync(event: StorageEvent) {
      if (event.key === preference || event.key === null)
        setEnabled(localStorage.getItem(preference) === 'true')
    }
    window.addEventListener('storage', sync)
    const refresh = () => setEnabled(isLiveImportEnabled())
    window.addEventListener('pageshow', refresh)
    refresh()
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('pageshow', refresh)
    }
  }, [supported])
  const { isActive, linkedSlot } = useMemo(() => {
    function isActive() {
      return (
        connected &&
        database.isActive() &&
        localStorage.getItem(preference) === 'true'
      )
    }
    function linkedSlot(accountId: string) {
      if (database.liveImport.accountId === accountId) return database.dbIndex
      for (const index of databases.keys()) {
        const slot = index + 1
        if (slot === database.dbIndex) continue
        const linked = slotAccount(slot)
        if (linked === null) return null
        if (linked === accountId) return slot
      }
      return undefined
    }
    return { isActive, linkedSlot }
  }, [connected, database, databases])
  const receiveDelta = useEffectEvent(
    (changes: LiveDelta, current: () => LiveImportState) => {
      if (synced.current !== database || !isActive()) return false
      const result = database.liveImport.applyDelta(changes)
      if (result === 'snapshot-required') return false
      latest.current = current
      if (result === 'applied' || result === 'duplicate')
        setState({ status: 'live', liveAccountId: changes.account.id })
      else {
        synced.current = undefined
        if (result === 'invalid' || result === 'unknown')
          setState(refused(result, database, current()))
        else setState({ ...current(), status: 'paused', problem: result })
      }
      return true
    }
  )
  // Kept for the whole login, as the account can still get another slot.
  const accountData = useRef<ReceivedAccountData | undefined>(undefined)
  function saveAccountData() {
    const received = accountData.current
    if (received?.accountId !== database.liveImport.accountId) return
    if (!received || !isActive()) return
    try {
      database.accountData.receive(received.data)
    } catch {
      // The storage is full, which the gear reports. The next update has all of
      // this again.
    }
  }
  const receiveAccountData = useEffectEvent((received: ReceivedAccountData) => {
    accountData.current = received
    saveAccountData()
  })
  const catchUpAccountData = useEffectEvent(saveAccountData)
  const receive = useEffectEvent((next: LiveImportState) => {
    synced.current = undefined
    latest.current = () => next
    const { snapshot } = next
    if (!snapshot) return setState(next)
    if (!isActive()) return setState({ status: 'paused', problem: 'stale' })
    const linked = linkedSlot(snapshot.account.id)
    if (linked === null)
      return setState({ status: 'paused', problem: 'failed' })
    if (linked && linked !== database.dbIndex)
      return setState({
        status: 'paused',
        snapshot,
        linkedSlot: linked,
      })
    if (!database.liveImport.accountId) return setState(next)
    if (linked !== database.dbIndex)
      return setState({ status: 'paused', snapshot })
    const result = database.liveImport.apply(
      snapshot,
      undefined,
      next.receivedAt
    )
    if (result === 'invalid' || result === 'unknown')
      return setState(refused(result, database, next))
    if (result === 'applied' || result === 'duplicate') {
      synced.current = database
      return setState({ status: 'live', liveAccountId: snapshot.account.id })
    }
    setState({
      status: 'paused',
      snapshot,
      problem: result === 'failed' ? 'failed' : 'stale',
    })
  })
  // Wait for the new slot's backup and cross-tab listeners before catching
  // up. The tab that initiated a swap can itself be on standby.
  useEffect(() => {
    if (!connected || !ready || !database.isActive()) return
    // Backfill pre-index slots once before the socket delivers any inventory.
    for (const index of databases.keys())
      if (index + 1 !== database.dbIndex) slotAccount(index + 1, true)
    const current = latest.current()
    if (current.snapshot) receive(current)
  }, [database, databases, connected, ready])
  // The account data can come before its slot is linked or active.
  const { liveAccountId } = state
  useEffect(() => {
    if (connected && database.liveImport.accountId === liveAccountId)
      catchUpAccountData()
  }, [database, connected, liveAccountId])
  useEffect(() => {
    if (!connected) {
      accountData.current = undefined
      receive({ status: 'connecting' })
      return
    }
    if (ready && client)
      return client.connectLiveImport(
        window.origin,
        receive,
        receiveDelta,
        receiveAccountData
      )
    let cancelled = false
    loadLiveImportClient().then(
      () => {
        if (!cancelled) setReady(true)
      },
      () => {
        if (!cancelled) receive({ status: 'disconnected' })
      }
    )
    return () => {
      cancelled = true
    }
  }, [connected, ready])

  const value = useMemo<LiveImportContextValue>(() => {
    function toggle(next: boolean) {
      if (!supported || isOutdated()) return
      if (next) localStorage.setItem(preference, 'true')
      else localStorage.removeItem(preference)
      setEnabled(next)
    }
    const confirm: LiveImportContextValue['confirm'] = (review) => {
      const { snapshot } = state
      // A socket event may have retired this review before React renders the
      // new state. The database also checks the preview and local inventory.
      if (
        !snapshot ||
        latest.current().snapshot !== snapshot ||
        !isActive() ||
        database.dbIndex !== review.slot ||
        linkedSlot(snapshot.account.id) !== undefined
      )
        return 'changed'
      const result = database.liveImport.apply(snapshot, review)
      if (result !== 'applied') return reviewError(result)
      synced.current = database
      setState({ status: 'live', liveAccountId: snapshot.account.id })
      return 'applied'
    }
    if (connected) return { ...state, enabled, setEnabled: toggle, confirm }
    let status: LiveImportState['status'] = 'off'
    if (!supported) status = 'unsupported'
    else if (outdated) status = 'outdatedTab'
    return { status, enabled, setEnabled: toggle, confirm }
  }, [
    enabled,
    connected,
    outdated,
    supported,
    state,
    isActive,
    database,
    linkedSlot,
  ])
  return (
    <LiveImportContext.Provider value={value}>
      <InventoryAccess
        value={
          !enabled
            ? 'off'
            : database.liveImport.accountId
              ? 'linked'
              : 'unlinked'
        }
      >
        {children}
      </InventoryAccess>
    </LiveImportContext.Provider>
  )
}
