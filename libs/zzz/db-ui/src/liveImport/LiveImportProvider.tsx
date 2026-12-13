import type { LiveImportPreview } from '@genshin-optimizer/zzz/db'
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useDatabaseContext } from '../context'
import { connectLiveImport, type LiveImportState } from './client'
import { origins } from './wire'

// localStorage is origin-scoped. Keep the opt-in outside slot data and backups.
const preference = 'zzzLiveImportEnabled'
type ImportState = LiveImportState & {
  linkedSlot?: number
  problem?: 'failed' | 'stale'
}
type LiveImportContextValue = ImportState & {
  enabled: boolean
  setEnabled: (enabled: boolean) => void
  confirm: (
    review: LiveImportPreview
  ) => 'applied' | 'failed' | 'changed' | 'invalidMessage'
}
const LiveImportContext = createContext<LiveImportContextValue | null>(null)
// Inventory rows only need to rerender when the lock changes, not for each
// snapshot or connection status update.
const InventoryAccess = createContext<'off' | 'unlinked' | 'linked'>('off')

// At commit time read the preference directly. Another tab can have toggled
// it before this document receives the corresponding storage event.
function isLiveImportEnabled() {
  return (
    origins.safeParse(window.origin).success &&
    localStorage.getItem(preference) === 'true'
  )
}

export function useInventoryLocked(slot?: { accountId?: string | undefined }) {
  const access = useContext(InventoryAccess)
  return slot ? access !== 'off' && !!slot.accountId : access === 'linked'
}

export function useLiveImport() {
  const context = useContext(LiveImportContext)
  if (!context) throw new Error('Missing LiveImportProvider')
  return context
}

export function LiveImportProvider({ children }: { children: ReactNode }) {
  const supported = origins.safeParse(window.origin).success
  const { database, databases } = useDatabaseContext()
  const [enabled, setEnabled] = useState(isLiveImportEnabled)
  const [state, setState] = useState<ImportState>({ status: 'connecting' })
  const latest = useRef<LiveImportState>(state)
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
  function isActive() {
    return (
      enabled &&
      database.isCurrent() &&
      localStorage.getItem(preference) === 'true' &&
      database.dbIndex === Number(localStorage.getItem('zzz_dbIndex'))
    )
  }
  function linkedDatabase(accountId: string) {
    if (database.liveImport.accountId === accountId) return database
    // Reading a lazy slot initializes it and can create a backup. Only open
    // existing slots, and check the actual link rather than the summary cache.
    for (const index of databases.keys()) {
      if (
        index + 1 === database.dbIndex ||
        !(`zzz_extraDatabase_${index + 1}` in localStorage)
      )
        continue
      const slot = databases[index]
      if (slot.liveImport.accountId === accountId) return slot
    }
    return undefined
  }
  const receive = useEffectEvent((next: LiveImportState) => {
    latest.current = next
    const { snapshot } = next
    if (!snapshot) return setState(next)
    if (!isActive()) return setState({ status: 'paused', problem: 'stale' })
    const linked = linkedDatabase(snapshot.account.id)
    if (linked && linked !== database)
      return setState({
        status: 'paused',
        snapshot,
        linkedSlot: linked.dbIndex,
      })
    if (!database.liveImport.accountId) return setState(next)
    if (linked !== database) return setState({ status: 'paused', snapshot })
    const result = database.liveImport.apply(snapshot)
    if (result === 'invalid') return setState({ status: 'invalidMessage' })
    if (result === 'applied' || result === 'duplicate')
      return setState({ status: 'live', snapshot })
    setState({
      status: 'paused',
      snapshot,
      problem: result === 'failed' ? 'failed' : 'stale',
    })
  })
  // Wait for the new slot's backup and cross-tab listeners before catching
  // up. The tab that initiated a swap can itself be on standby.
  useEffect(() => {
    if (enabled && latest.current.snapshot) receive(latest.current)
  }, [databases, enabled])
  useEffect(() => {
    if (enabled) return connectLiveImport(window.origin, receive)
    receive({ status: 'connecting' })
    return
  }, [enabled])

  function toggle(next: boolean) {
    if (!supported) return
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
      latest.current.snapshot !== snapshot ||
      !isActive() ||
      database.dbIndex !== review.slot ||
      linkedDatabase(snapshot.account.id)
    )
      return 'changed'
    const result = database.liveImport.apply(snapshot, review)
    if (result === 'invalid') return 'invalidMessage'
    if (result === 'failed') return 'failed'
    if (result !== 'applied') return 'changed'
    setState({ status: 'live', snapshot })
    return 'applied'
  }
  const value: LiveImportContextValue = enabled
    ? { ...state, enabled, setEnabled: toggle, confirm }
    : {
        status: supported ? 'off' : 'unsupported',
        enabled,
        setEnabled: toggle,
        confirm,
      }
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
