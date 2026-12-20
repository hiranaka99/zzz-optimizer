export const dbVersionKeys = ['zzz_db_ver'] as const
export type DbVersionKey = (typeof dbVersionKeys)[number]

export const dbIndexKeys = ['zzz_dbIndex'] as const
export type DbIndexKey = (typeof dbIndexKeys)[number]

export type StorageType = 'zzz'

/** Read once and only repair storage if validation changed the serialized value. */
export function hydrateRecord<T>(
  storage: DBStorage,
  key: string,
  hydrate: (input: unknown) => T | undefined,
  serialize: (value: T) => string = JSON.stringify
) {
  const raw = storage.getString(key)
  let value: unknown
  if (raw) {
    try {
      value = JSON.parse(raw)
    } catch {
      // Missing and malformed entries both need to be rebuilt or removed.
    }
  }
  const record = hydrate(value)
  const canonical = record === undefined ? undefined : serialize(record)
  if (canonical === raw) return
  if (canonical === undefined) storage.remove(key)
  else storage.setString(key, canonical)
}

export interface DBStorage {
  keys: string[]
  entries: [key: string, value: string][]
  dbVersionKey: DbVersionKey
  dbIndexKey: DbIndexKey

  get(key: string): any | undefined
  set(key: string, value: any): void

  getString(key: string): string | undefined
  setString(key: string, value: string): void
  remove(key: string): void
  removeForKeys(shouldRemove: (key: string) => boolean): void

  copyFrom(other: DBStorage): void
  clear(): void
  getDBVersion(): number
  setDBVersion(version: number): void
  getDBIndex(): 1 | 2 | 3 | 4
  setDBIndex(ind: 1 | 2 | 3 | 4): void
}
