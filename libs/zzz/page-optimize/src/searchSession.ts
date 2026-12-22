import { createContext, useContext, useSyncExternalStore } from 'react'

/** What a running search can be stopped by, other than Cancel. */
export type StopReason =
  | 'hitMode'
  | 'target'
  | 'statLimits'
  | 'discFilters'
  | 'wengineFilters'
  | 'buildLimit'
  | 'workers'
  | 'setup'
  | 'inventory'

export type SearchState = {
  status: 'idle' | 'running' | 'failed'
  /** Whole percent, once the number of combinations is known. */
  percent?: number
  /** False while a requirement is missing. Unknown until the panel mounts. */
  ready?: boolean
  /** Builds found by a search that nobody has looked at yet. */
  found?: number
  stopped?: StopReason
  /** A start waits for the search panel, which can be hidden or unloaded. */
  requested: boolean
}

const initial: SearchState = { status: 'idle', requested: false }

/**
 * Links the search panel to the controls in the command bar, which stay on
 * screen on both tabs. The panel owns the search; this only mirrors it.
 */
export class SearchSession {
  private state = initial
  private listeners = new Set<() => void>()
  /** Set by the mounted search panel. */
  onCancel?: () => void

  get = () => this.state
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
  set(change: Partial<SearchState>) {
    const next = { ...this.state, ...change }
    const keys = Object.keys(next) as (keyof SearchState)[]
    if (keys.every((key) => next[key] === this.state[key])) return
    this.state = next
    for (const listener of this.listeners) listener()
  }
  request = () =>
    this.set({ requested: true, stopped: undefined, found: undefined })
  cancel = () => this.onCancel?.()
}

export const SearchSessionContext = createContext<SearchSession | null>(null)

export function useSearchSession() {
  const session = useContext(SearchSessionContext)
  if (!session) throw new Error('Missing SearchSessionContext')
  return session
}

/** Subscribe to one part of the session. Progress changes many times a second. */
export function useSearchState<T extends string | number | boolean | undefined>(
  select: (state: SearchState) => T
) {
  const session = useSearchSession()
  return useSyncExternalStore(session.subscribe, () => select(session.get()))
}
