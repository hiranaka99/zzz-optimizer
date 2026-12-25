import type { DbVersionKey } from '@genshin-optimizer/common/database'
import { useDatabases } from '@genshin-optimizer/common/database-ui'
import { isOutdated, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import type { ReactNode } from 'react'
import {
  useCallback,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'
import { DatabaseContext, type DatabaseContextObj } from '../context'

const revisionKey = 'zzz_databaseRevision'
const metaKey = 'zzz_dbMeta'
const versionKey: DbVersionKey = 'zzz_db_ver'
function activeSlot() {
  return Number.parseInt(localStorage.getItem('zzz_dbIndex') || '1')
}

// Keep the socket and route mounted while replacing both the active inventory
// and lazy slot caches. A revision belongs to one generation of those caches.
function generation() {
  let revision = localStorage.getItem(revisionKey)
  const current = () =>
    !isOutdated() && revision === localStorage.getItem(revisionKey)
  let pending = false
  function publish() {
    if (pending || !current()) return
    pending = true
    queueMicrotask(() => {
      pending = false
    })
    const next = crypto.getRandomValues(new Uint32Array(4)).join('-')
    localStorage.setItem(revisionKey, next)
    revision = next
  }
  return { current, publish }
}

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [cache, setCache] = useState(generation)
  const [backgroundSync, setBackgroundSync] = useState(false)
  const [index, setIndex] = useState(activeSlot)
  const [databases, replace, reload] = useDatabases(
    ZzzDatabase,
    index,
    ZzzDatabase.loadBackup,
    'zzz'
  )
  const database = databases[index - 1]
  const reloadDatabases = useCallback(
    (next = generation()) => {
      // Keep the inventory that this version can still show.
      if (isOutdated()) return
      setCache(next)
      const active = activeSlot()
      setIndex(active)
      reload(active)
    },
    [reload]
  )
  const refresh = useEffectEvent(() => {
    // Asking is what notifies the listeners, which show the message and give up
    // Live Import. So ask first, also in a hidden tab.
    if (isOutdated()) return
    if (cache.current()) {
      database.dbMeta.syncOptCharKey()
      return
    }
    if (!backgroundSync && document.visibilityState === 'hidden') return
    reloadDatabases()
  })
  useLayoutEffect(() => {
    const sync = (event: StorageEvent) => {
      if (
        !event.key ||
        event.key === revisionKey ||
        event.key === versionKey ||
        event.key === metaKey
      )
        refresh()
    }
    window.addEventListener('storage', sync)
    window.addEventListener('pageshow', refresh)
    document.addEventListener('visibilitychange', refresh)
    refresh()
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('pageshow', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [backgroundSync])
  useLayoutEffect(() => database.watchBackup(cache), [database, cache])
  const dbContextObj: DatabaseContextObj = useMemo(
    () => ({
      databases,
      database,
      setBackgroundSync,
      reloadDatabases,
      setDatabase(index, db) {
        // An inactive save may outlive this generation. Notify peers of
        // the committed slot and load the latest live records as well.
        if (!cache.current()) {
          const next = generation()
          next.publish()
          reloadDatabases(next)
          return
        }
        setIndex(activeSlot())
        replace(index, db)
        cache.publish()
      },
    }),
    [databases, database, replace, reloadDatabases, cache]
  )
  return (
    <DatabaseContext.Provider value={dbContextObj}>
      {children}
    </DatabaseContext.Provider>
  )
}
