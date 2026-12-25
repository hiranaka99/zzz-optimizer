import { deepFreeze } from '@genshin-optimizer/common/util'
import type { TriggerString } from './common'
import type { Database } from './Database'

export class DataManagerBase<
  CacheKey extends string,
  DataKey extends string,
  CacheValue extends StorageValue,
  StorageValue,
  DatabaseType extends Database,
> {
  database: DatabaseType
  /**
   * The "list name" when an DataManagerBase is exported to database JSON
   */
  dataKey: DataKey

  constructor(database: DatabaseType, goKey: DataKey) {
    this.database = database
    this.dataKey = goKey
  }

  data: Partial<Record<CacheKey, CacheValue>> = Object.create(null)
  private count = 0
  private nextIndex = 0
  // Each import reserves IDs in its own growing set, independently of storage.
  private readonly reservedIndices = new WeakMap<Set<string>, number>()
  get size() {
    return this.count
  }
  /** Read through to a stable source while staging a synchronous patch.
   * Only changed rows are enumerable. Keep allocation in sync with the source. */
  stageFrom(source: this) {
    this.data = Object.create(source.data)
    this.count = source.count
    this.nextIndex = source.nextIndex
  }
  /** Seed an empty preview with its own map of immutable records. */
  copyFrom(source: this) {
    this.data = Object.assign(Object.create(null), source.data)
    this.count = source.count
    this.nextIndex = source.nextIndex
    this.cachedKeys = source.cachedKeys
    this.cachedValues = source.cachedValues
    this.cachedEntries = undefined
  }
  listeners: Partial<Record<CacheKey, Set<DataManagerCallback<CacheKey>>>> =
    Object.create(null)
  private readonly anyListeners = new Set<DataManagerCallback<CacheKey>>()
  private readonly storeListeners = new Set<() => void>()
  /** Snapshot subscribers see the final state. Item events stay synchronous. */
  followStore(callback: () => void) {
    this.storeListeners.add(callback)
    return () => {
      this.storeListeners.delete(callback)
    }
  }
  private publishStore = () => {
    this.storeListeners.forEach((notify) => notify())
  }
  protected notifyStore() {
    if (this.storeListeners.size) this.database.notifyStore(this.publishStore)
  }

  toStorageKey(key: CacheKey): string {
    return key
  }
  toCacheKey(key: string): CacheKey {
    return key as CacheKey
  }
  validate(obj: unknown, _key: CacheKey): StorageValue | undefined {
    return obj as StorageValue
  }
  toCache(storageObj: StorageValue, id: CacheKey): CacheValue | undefined {
    return { ...storageObj, id } as CacheValue
  }
  deCache(cacheObj: CacheValue): StorageValue {
    const { id, ...storageObj } = cacheObj as any
    return storageObj
  }
  followAny(callback: DataManagerCallback<CacheKey>): () => void {
    this.anyListeners.add(callback)
    return () => {
      this.anyListeners.delete(callback)
    }
  }
  follow(key: CacheKey, callback: DataManagerCallback<CacheKey>) {
    if (!key) return () => {}
    const listeners = (this.listeners[key] ??= new Set())
    listeners.add(callback)
    return () => {
      listeners.delete(callback)
      if (!listeners.size && this.listeners[key] === listeners)
        delete this.listeners[key]
    }
  }
  // Caching and freezing keys, values and entries to be immutable references for useSyncExternalStore
  cachedKeys: readonly CacheKey[] | undefined = undefined
  get keys() {
    if (!this.cachedKeys)
      this.cachedKeys = Object.freeze(
        Object.keys(this.data)
      ) as readonly CacheKey[]
    return this.cachedKeys
  }
  cachedValues: readonly CacheValue[] | undefined = undefined
  get values() {
    if (!this.cachedValues)
      this.cachedValues = Object.freeze(
        Object.values(this.data)
      ) as readonly CacheValue[]
    return this.cachedValues
  }
  cachedEntries: readonly [CacheKey, CacheValue][] | undefined = undefined
  get entries() {
    if (!this.cachedEntries)
      this.cachedEntries = Object.freeze(
        Object.entries(this.data)
      ) as readonly [CacheKey, CacheValue][]
    return this.cachedEntries
  }
  get(key: CacheKey | '' | undefined): CacheValue | undefined {
    return key ? this.data[key] : undefined
  }
  getStorage(key: CacheKey): StorageValue {
    return this.database.storage.get(this.toStorageKey(key))
  }
  set(
    key: CacheKey,
    valueOrFunc:
      | Partial<StorageValue>
      | ((v: StorageValue) => Partial<StorageValue> | void | false),
    notify = true
  ): boolean {
    // A preview can have a frozen record without a backing storage entry.
    // Update callbacks are allowed to mutate nested objects in their input.
    const cached = this.data[key]
    let old = cached ? this.deCache(cached) : undefined
    let value
    if (typeof valueOrFunc === 'function') {
      if (!old) {
        this.trigger(key, 'invalid', valueOrFunc)
        return false
      }
      old = structuredClone(old)
      value = valueOrFunc(old) ?? old
    } else value = valueOrFunc
    if (value === false) return false
    const validated = this.validate({ ...(old ?? {}), ...value }, key)
    if (!validated) {
      this.trigger(key, 'invalid', value)
      return false
    }
    return this.setValidated(key, validated, !old && notify ? 'new' : 'update')
  }
  protected setValidated(
    key: CacheKey,
    validated: StorageValue,
    reason: 'new' | 'update'
  ) {
    const cached = this.toCache(validated, key)
    if (!cached) {
      this.trigger(key, 'invalid', validated)
      return false
    }
    this.setCached(key, cached, reason)
    return true
  }
  protected cache(key: CacheKey, cached: CacheValue, layers = 6) {
    if (!this.data[key]) {
      this.count++
      this.cachedKeys = undefined
    }
    // Team frame stat tags are six layers deep and shared by import previews.
    this.data[key] = deepFreeze(cached, layers)
  }
  setCached(
    key: CacheKey,
    cached: CacheValue,
    reason: 'new' | 'update' = 'update'
  ) {
    this.cache(key, cached)
    this.saveStorageEntry(key, cached)
    this.trigger(key, reason, cached)
  }
  /** Trigger update event */
  trigger(key: CacheKey, reason: TriggerString, object?: any) {
    if (reason === 'new' || reason === 'remove') {
      this.cachedKeys = undefined
      this.cachedValues = undefined
      this.cachedEntries = undefined
    }
    if (reason === 'update') {
      this.cachedValues = undefined
      this.cachedEntries = undefined
    }
    this.listeners[key]?.forEach((cb) => cb(key, reason, object))
    this.anyListeners.forEach((cb) => cb(key, reason, object))
    if (reason !== 'invalid') this.notifyStore()
  }
  protected uncache(key: CacheKey) {
    const rem = this.data[key]
    if (!rem) return rem
    // A deletion on a staged manager must shadow the source row.
    if (Object.getPrototypeOf(this.data)) this.data[key] = undefined
    else delete this.data[key]
    this.count--
    this.nextIndex = 0
    this.cachedKeys = undefined
    this.cachedEntries = undefined
    this.cachedValues = undefined
    return rem
  }
  remove(key: CacheKey, notify = true) {
    const rem = this.uncache(key)
    if (!rem) return rem
    this.removeStorageEntry(key)

    if (notify) this.trigger(key, 'remove', rem)
    delete this.listeners[key]
    return rem
  }
  /**
   * change the id of the entry in `oldKey` to a `newKey`.
   * Will fail if
   *   oldKey == newKey
   *   data[oldKey] doesnt exist
   *   data[newKey] exists
   *   setting data[newKey] fails.
   * @param oldKey
   * @param newKey
   * @param notify
   * @returns
   */
  changeId(oldKey: CacheKey, newKey: CacheKey, notify = false): boolean {
    if (oldKey === newKey) return false
    const value = this.get(oldKey)
    if (!value) return false
    if (this.get(newKey)) return false
    if (!this.set(newKey, value, notify)) return false
    this.remove(oldKey, notify)
    return true
  }
  get goKeySingle() {
    if (this.dataKey.endsWith('s')) return this.dataKey.slice(0, -1)
    return this.dataKey
  }
  protected isReservedKey(_key: string) {
    return false
  }
  generateKey(keys?: Set<string>): string {
    let index = keys
      ? Math.max(keys.size, this.reservedIndices.get(keys) ?? 0)
      : Math.max(this.size, this.nextIndex)
    const prefix = this.goKeySingle
    while (true) {
      const key = `${prefix}_${index}`
      if (
        !this.isReservedKey(key) &&
        (keys ? !keys.has(key) : !this.data[key as CacheKey])
      ) {
        if (keys) this.reservedIndices.set(keys, index)
        else this.nextIndex = index
        return key
      }
      index++
    }
  }

  clear() {
    for (const key in this.data) {
      this.remove(key)
    }
  }
  removeStorageEntry(key: CacheKey) {
    this.database.storage.remove(this.toStorageKey(key))
  }
  saveStorageEntry(key: CacheKey, cached: CacheValue) {
    this.database.storage.set(this.toStorageKey(key), this.deCache(cached))
  }
  saveStorage() {
    Object.entries(this.data).forEach(([k, v]) =>
      this.saveStorageEntry(k as CacheKey, v as CacheValue)
    )
  }
}
export type DataManagerCallback<Arg> = (
  key: Arg,
  reason: TriggerString,
  object: any
) => void
