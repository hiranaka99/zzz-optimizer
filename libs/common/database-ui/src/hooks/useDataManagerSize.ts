import type {
  Database,
  DataManagerBase,
} from '@genshin-optimizer/common/database'
import { useCallback, useSyncExternalStore } from 'react'

export function useDataManagerSize<
  A extends string,
  B extends string,
  C extends D,
  D,
  E extends Database,
>(manager: DataManagerBase<A, B, C, D, E>) {
  return useSyncExternalStore(
    useCallback(
      (notify) =>
        manager.followAny((_key, reason) => {
          if (reason === 'new' || reason === 'remove') notify()
        }),
      [manager]
    ),
    () => manager.size
  )
}
