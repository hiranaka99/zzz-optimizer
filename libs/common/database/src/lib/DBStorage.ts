export const dbVersionKey = 'zzz_db_ver'
export const dbIndexKey = 'zzz_dbIndex'

/** Read once and only repair storage if validation changed the serialized value. */
export function hydrateRecord(
  storage: DBStorage,
  key: string,
  hydrate: (input: unknown) => unknown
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
  const canonical = JSON.stringify(record)
  if (canonical === raw) return
  if (canonical === undefined) storage.remove(key)
  else storage.setString(key, canonical)
}

export abstract class DBStorage {
  protected abstract readonly storage: Storage | Record<string, string>

  abstract getString(key: string): string | undefined
  abstract setString(key: string, value: string): void
  abstract remove(key: string): void

  get keys(): string[] {
    return Object.keys(this.storage)
  }
  get entries(): [key: string, value: string][] {
    return Object.entries(this.storage)
  }

  get(key: string) {
    const raw = this.getString(key)
    if (!raw) return undefined
    try {
      return JSON.parse(raw)
    } catch {
      this.remove(key)
      return undefined
    }
  }
  set(key: string, value: unknown) {
    this.setString(key, JSON.stringify(value))
  }

  copyFrom(other: DBStorage) {
    for (const [key, value] of other.entries) this.setString(key, value)
  }
  getDBVersion(): number {
    return Number.parseInt(this.getString(dbVersionKey) ?? '0')
  }
  setDBVersion(version: number) {
    this.setString(dbVersionKey, String(version))
  }
  setDBIndex(index: 1 | 2 | 3 | 4) {
    this.setString(dbIndexKey, String(index))
  }
}
