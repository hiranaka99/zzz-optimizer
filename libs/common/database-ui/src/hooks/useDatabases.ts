import {
  type Database,
  DBLocalStorage,
  type DBStorage,
  SandboxStorage,
  type StorageType,
} from '@genshin-optimizer/common/database'
import { shallowCompareObj } from '@genshin-optimizer/common/util'
import { useCallback, useMemo, useState } from 'react'

export function useDatabases<DB extends Database>(
  DatabaseClass: new (dbIndex: 1 | 2 | 3 | 4, dbStorage: DBStorage) => DB,
  dbIndex: number,
  loadBackup: (index: number) => Record<string, string>,
  storageType?: StorageType
) {
  const load = useCallback(
    (active: number) => {
      return ([1, 2, 3, 4] as const).map((index) => {
        if (index === active) {
          const db = new DatabaseClass(
            index,
            new DBLocalStorage(localStorage, storageType)
          )
          return () => db
        }

        let cached: DB | undefined
        return () => {
          if (cached) return cached
          const snapshot = loadBackup(index)
          // Hydration migrates and validates in place. Compare against the
          // original string entries only after construction succeeds.
          const entries = { ...snapshot }
          const db = new DatabaseClass(
            index,
            new SandboxStorage(entries, storageType)
          )
          if (!shallowCompareObj(snapshot, entries))
            // A failed migration save leaves the original backup for a retry.
            void db.toExtraLocalDB().catch(console.error)
          cached = db
          return db
        }
      })
    },
    [DatabaseClass, loadBackup, storageType]
  )
  const [slots, setSlots] = useState(() => load(dbIndex))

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
  const reload = useCallback((active: number) => setSlots(load(active)), [load])
  return [databases, setDatabase, reload] as const
}
