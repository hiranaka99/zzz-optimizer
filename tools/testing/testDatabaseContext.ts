import type { ZzzDatabase } from '@genshin-optimizer/zzz/db'

export function testDatabaseContext(database: ZzzDatabase) {
  return {
    database,
    databases: [database],
    setDatabase: () => {},
    reloadDatabases: () => {},
    setBackgroundSync: () => {},
  }
}
