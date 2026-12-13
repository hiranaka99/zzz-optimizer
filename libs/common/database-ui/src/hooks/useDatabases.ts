import {
  type Database,
  DBLocalStorage,
  type DBStorage,
  loadJsonOrB64GzipFromStorage,
  SandboxStorage,
  type StorageType,
} from '@genshin-optimizer/common/database'
import { shallowCompareObj } from '@genshin-optimizer/common/util'
import { useCallback, useMemo, useState } from 'react'

export function useDatabases<DB extends Database>(
  DatabaseClass: new (dbIndex: 1 | 2 | 3 | 4, dbStorage: DBStorage) => DB,
  dbIndex: number,
  newTabKey: string,
  storageType?: StorageType
) {
  function load(active: number) {
    return ([1, 2, 3, 4] as const).map((index) => {
      if (index === active) {
        const db = new DatabaseClass(
          index,
          new DBLocalStorage(localStorage, storageType)
        )
        return () => db
      }

      const dbName = `${storageType ? `${storageType}_` : ''}extraDatabase_${index}`
      let cached: DB | undefined
      return () => {
        if (cached) return cached
        const snapshot = loadJsonOrB64GzipFromStorage(dbName)
        // Hydration migrates and validates in place. Compare against the
        // original string entries only after construction succeeds.
        const entries = { ...snapshot }
        const db = new DatabaseClass(
          index,
          new SandboxStorage(entries, storageType)
        )
        if (!shallowCompareObj(snapshot, entries)) db.toExtraLocalDB()
        cached = db
        return db
      }
    })
  }
  const [slots, setSlots] = useState(() => {
    localStorage.removeItem(newTabKey)
    localStorage.setItem(newTabKey, 'debug')
    return load(dbIndex)
  })

  // Keep the indexed Settings API, but copy loaders instead of reading every
  // inventory when switching or replacing a single slot.
  const databases = useMemo(() => {
    const result: DB[] = []
    slots.forEach((get, index) =>
      Object.defineProperty(result, index, { enumerable: true, get })
    )
    return result
  }, [slots])
  const setDatabase = useCallback((index: number, db: DB) => {
    setSlots((current) =>
      current.map((get, i) => (i === index ? () => db : get))
    )
  }, [])
  return [
    databases,
    setDatabase,
    (active: number) => setSlots(load(active)),
  ] as const
}
