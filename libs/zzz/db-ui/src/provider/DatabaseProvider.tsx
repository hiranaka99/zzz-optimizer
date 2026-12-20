import { useDatabases } from '@genshin-optimizer/common/database-ui'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import type { ReactNode } from 'react'
import { useEffectEvent, useLayoutEffect, useMemo, useState } from 'react'
import { DatabaseContext, type DatabaseContextObj } from '../context'

const revisionKey = 'zzz_databaseRevision'
function activeSlot() {
  return Number.parseInt(localStorage.getItem('zzz_dbIndex') || '1')
}

// Keep the socket and route mounted while replacing both the active inventory
// and lazy slot caches. A revision belongs to one generation of those caches.
function generation() {
  let revision = localStorage.getItem(revisionKey)
  const current = () => revision === localStorage.getItem(revisionKey)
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
  const [index, setIndex] = useState(activeSlot)
  const [databases, replace, reload] = useDatabases(
    ZzzDatabase,
    index,
    ZzzDatabase.loadBackup,
    'zzz'
  )
  const database = databases[index - 1]
  const refresh = useEffectEvent(() => {
    if (document.visibilityState === 'hidden' || cache.current()) return
    setCache(generation())
    const active = activeSlot()
    setIndex(active)
    reload(active)
  })
  useLayoutEffect(() => {
    const sync = (event: StorageEvent) => {
      if (!event.key || event.key === revisionKey) refresh()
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
  }, [])
  useLayoutEffect(() => database.watchBackup(cache), [database, cache])
  const dbContextObj: DatabaseContextObj = useMemo(
    () => ({
      databases,
      database,
      setDatabase(index, db) {
        setIndex(activeSlot())
        replace(index, db)
        cache.publish()
      },
    }),
    [databases, database, replace, cache]
  )
  return (
    <DatabaseContext.Provider value={dbContextObj}>
      {children}
    </DatabaseContext.Provider>
  )
}
