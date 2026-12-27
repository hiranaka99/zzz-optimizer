import type {
  Database,
  DataManagerBase,
} from '@genshin-optimizer/common/database'
import { useCallback, useSyncExternalStore } from 'react'

type ItemManager<Key extends string, Value> = Pick<
  DataManagerBase<Key, string, Value, unknown, Database>,
  'get' | 'follow'
>

export function useDataManagerBase<Key extends string, Value>(
  manager: ItemManager<Key, Value>,
  key: NoInfer<Key> | '' | undefined
) {
  return useSyncExternalStore(
    useCallback(
      (callback: () => void) => manager.follow(key, callback),
      [manager, key]
    ),
    () => manager.get(key)
  )
}

type Store = { followStore(callback: () => void): () => void }

function useStore<T>(manager: Store, read: () => T) {
  return useSyncExternalStore(
    useCallback((notify) => manager.followStore(notify), [manager]),
    read
  )
}

export function useDataManagerEntries<T>(
  manager: Store & { readonly entries: T }
) {
  return useStore(manager, () => manager.entries)
}

export function useDataManagerKeys<T>(manager: Store & { readonly keys: T }) {
  return useStore(manager, () => manager.keys)
}

export function useDataManagerSize(manager: Store & { readonly size: number }) {
  return useStore(manager, () => manager.size)
}

export function useDataManagerValues<T>(
  manager: Store & { readonly values: T }
) {
  return useStore(manager, () => manager.values)
}
