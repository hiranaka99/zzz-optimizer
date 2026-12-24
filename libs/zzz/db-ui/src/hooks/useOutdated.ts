import { followOutdated, isOutdated } from '@genshin-optimizer/zzz/db'
import { useSyncExternalStore } from 'react'

/** Whether this tab has stopped saving because a newer version took over. */
export function useOutdated() {
  return useSyncExternalStore(followOutdated, isOutdated)
}
