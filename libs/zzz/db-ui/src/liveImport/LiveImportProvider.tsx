import type { LiveSnapshot } from '@genshin-optimizer/zzz/db'
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react'
import { connectLiveImport, type LiveImportState } from './client'
import { origins } from './wire'

// localStorage is origin-scoped. Keep the opt-in outside slot data and backups.
const preference = 'zzzLiveImportEnabled'
type LiveImportContextValue = LiveImportState & {
  enabled: boolean
  setEnabled: (enabled: boolean) => void
}
const LiveImportContext = createContext<LiveImportContextValue | null>(null)
export function useLiveImport() {
  const context = useContext(LiveImportContext)
  if (!context) throw new Error('Missing LiveImportProvider')
  return context
}

export function LiveImportProvider({
  children,
  getImportStatus,
}: {
  children: ReactNode
  // The account/slot integration decides whether the current inventory may go live.
  getImportStatus?: (
    snapshot: LiveSnapshot
  ) => 'live' | 'reviewRequired' | 'paused'
}) {
  const supported = origins.safeParse(window.origin).success
  const [enabled, setEnabled] = useState(
    () => supported && localStorage.getItem(preference) === 'true'
  )
  const [state, setState] = useState<LiveImportState>({ status: 'connecting' })

  useEffect(() => {
    if (!supported) return
    function sync(event: StorageEvent) {
      if (event.key === preference || event.key === null)
        setEnabled(localStorage.getItem(preference) === 'true')
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [supported])
  useEffect(() => {
    if (enabled) return connectLiveImport(window.origin, setState)
    setState({ status: 'connecting' })
    return
  }, [enabled])

  function toggle(next: boolean) {
    if (!supported) return
    if (next) localStorage.setItem(preference, 'true')
    else localStorage.removeItem(preference)
    setEnabled(next)
  }
  const status =
    state.snapshot && getImportStatus
      ? getImportStatus(state.snapshot)
      : state.status
  const value: LiveImportContextValue = enabled
    ? { ...state, status, enabled, setEnabled: toggle }
    : { status: supported ? 'off' : 'unsupported', enabled, setEnabled: toggle }
  return (
    <LiveImportContext.Provider value={value}>
      {children}
    </LiveImportContext.Provider>
  )
}
