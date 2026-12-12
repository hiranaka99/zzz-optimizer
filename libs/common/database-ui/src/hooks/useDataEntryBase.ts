import type { DataEntryBase } from '@genshin-optimizer/common/database'
import { useCallback, useSyncExternalStore } from 'react'

type Entry<T> = Pick<
  DataEntryBase<string, string, T, unknown>,
  'get' | 'follow'
>

export function useDataEntryBase<T>(entry: Entry<T>): T
/** Select a primitive or stable reference so unrelated updates skip rendering. */
export function useDataEntryBase<T, Selected>(
  entry: Entry<T>,
  select: (value: T) => Selected
): Selected
export function useDataEntryBase<T>(
  entry: Entry<T>,
  select?: (value: T) => unknown
) {
  return useSyncExternalStore(
    useCallback(
      (callback: () => void) =>
        entry?.follow((r) => r === 'update' && callback()),
      [entry]
    ),
    () => (select ? select(entry.get()) : entry.get())
  )
}
