import { deepFreeze } from '@genshin-optimizer/common/util'
import type { TriggerString } from './common'
import type { Database } from './Database'
import { hydrateRecord } from './DBStorage'

export class DataEntryBase<
  // Key used to reference this data entry
  Key extends string,
  // Key used as key for exim
  Datakey extends string,
  CacheValue,
  StorageValue,
  DatabaseType extends Database = Database,
> {
  database: DatabaseType
  init: (database: DatabaseType) => StorageValue
  data!: CacheValue
  key: Key
  dataKey: Datakey
  constructor(
    database: DatabaseType,
    key: Key,
    init: (database: DatabaseType) => StorageValue,
    dataKey: Datakey,
    initial?: CacheValue
  ) {
    this.database = database
    this.key = key
    this.init = init
    this.dataKey = dataKey
    if (initial !== undefined) {
      this.data = initial
      return
    }
    hydrateRecord(database.storage, this.toStorageKey(), (value) => {
      const validated =
        (value != null ? this.validate(value) : undefined) ?? init(database)
      const cached = this.toCache(validated)
      if (!cached) throw new Error(`Invalid default for ${key}`)
      this.data = deepFreeze(cached)
      return this.deCache(cached)
    })
  }

  private readonly listeners = new Set<Callback<CacheValue>>()

  /**
   * Going from cache key to storage key
   */
  toStorageKey(): string {
    return this.key
  }
  get() {
    return this.data
  }
  validate(obj: unknown): StorageValue | undefined {
    return obj as StorageValue | undefined
  }
  toCache(storageObj: StorageValue): CacheValue | undefined {
    return { ...storageObj } as unknown as CacheValue
  }
  deCache(cacheObj: CacheValue): StorageValue {
    const { ...storageObj } = cacheObj
    return storageObj as unknown as StorageValue
  }
  getStorage(): StorageValue {
    return this.database.storage.get(this.toStorageKey())
  }
  set(
    valueOrFunc:
      | Partial<StorageValue>
      | ((v: StorageValue) => Partial<StorageValue> | undefined)
  ): boolean {
    let old = this.deCache(this.data)
    let value: Partial<StorageValue>
    if (typeof valueOrFunc === 'function') {
      // Callbacks may mutate nested values shared with the frozen cache.
      old = structuredClone(old)
      value = valueOrFunc(old) ?? old
    } else value = valueOrFunc
    const validated = this.validate({ ...old, ...value })
    if (!validated) {
      this.trigger('invalid', value)
      return false
    }
    const cached = this.toCache(validated)
    if (!cached) {
      this.trigger('invalid', value)
      return false
    }
    this.setCached(cached)
    return true
  }
  setCached(cached: CacheValue) {
    deepFreeze(cached)
    this.data = cached
    this.database.storage.set(this.toStorageKey(), this.deCache(cached))
    this.trigger('update', cached)
  }
  clear() {
    const data = this.toCache(this.init(this.database))
    if (!data) return
    this.data = data
    this.setCached(this.data)
  }
  clearStorage() {
    this.database.storage.remove(this.toStorageKey())
  }
  saveStorage() {
    this.database.storage.set(this.toStorageKey(), this.deCache(this.data))
  }

  trigger(reason: TriggerString, object?: unknown) {
    this.listeners.forEach((cb) => cb(reason, object as CacheValue))
  }
  follow(callback: Callback<CacheValue>) {
    this.listeners.add(callback)
    return () => {
      this.listeners.delete(callback)
    }
  }
}
type Callback<Obj> = (reason: TriggerString, object: Obj) => void
