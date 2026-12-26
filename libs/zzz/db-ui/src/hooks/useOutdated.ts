import { followOutdated, isOutdated } from '@genshin-optimizer/zzz/db'
import { useSyncExternalStore } from 'react'

/**
 * Whether this tab has stopped saving because a newer version took over. The app
 * already says so, so show no other error for it.
 */
export function useOutdated() {
  return useSyncExternalStore(followOutdated, isOutdated)
}
