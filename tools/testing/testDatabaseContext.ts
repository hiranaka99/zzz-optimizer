import type { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import type { DatabaseContextObj } from '@genshin-optimizer/zzz/db-ui'

export function testDatabaseContext(database: ZzzDatabase): DatabaseContextObj {
  return {
    database,
    databases: [database],
    setDatabase: () => {},
    reloadDatabases: () => {},
    setBackgroundSync: () => {},
  }
}
