import { useDatabases } from '@genshin-optimizer/common/database-ui'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import type { ReactNode } from 'react'
import { useLayoutEffect, useMemo } from 'react'
import { DatabaseContext, type DatabaseContextObj } from '../context'

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const dbIndex = Number.parseInt(localStorage.getItem('zzz_dbIndex') || '1')
  const [databases, setDatabase] = useDatabases(
    ZzzDatabase,
    dbIndex,
    'zzz_newTabDetection',
    'zzz'
  )
  const database = databases[dbIndex - 1]
  useLayoutEffect(() => database.watchBackup(), [database])
  const dbContextObj: DatabaseContextObj = useMemo(
    () => ({ databases, database, setDatabase }),
    [databases, database, setDatabase]
  )
  return (
    <DatabaseContext.Provider value={dbContextObj}>
      {children}
    </DatabaseContext.Provider>
  )
}
