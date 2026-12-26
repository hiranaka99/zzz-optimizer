import { DataManagerBase } from '@genshin-optimizer/common/database'
import type { IZenlessObjectDescription, IZZZDatabase, ZzzDatabase } from '..'
import { isOutdated } from './outdated'
export class DataManager<
  CacheKey extends string,
  DataKey extends string,
  CacheValue extends StorageValue,
  StorageValue,
> extends DataManagerBase<
  CacheKey,
  DataKey,
  CacheValue,
  StorageValue,
  ZzzDatabase
> {
  /** Raw storage strings for entries this version doesn't know, kept untouched. */
  protected skipped = new Map<string, string>()
  get skippedCount() {
    return this.skipped.size
  }
  get skippedKeys() {
    return this.skipped.keys()
  }
  isSkipped(key: CacheKey | string) {
    return this.skipped.has(this.toStorageKey(key as CacheKey))
  }
  protected override isReservedKey(key: string) {
    return this.isSkipped(key)
  }
  override copyFrom(source: this) {
    super.copyFrom(source)
    this.skipped = new Map(source.skipped)
  }
  override stageFrom(source: this) {
    super.stageFrom(source)
    this.skipped = new Map(source.skipped)
  }
  protected saveSkippedStorage() {
    if (this.database.isStaging) return
    for (const [storageKey, raw] of this.skipped)
      this.database.storage.setString(storageKey, raw)
  }
  override saveStorage() {
    super.saveStorage()
    this.saveSkippedStorage()
  }
  get storageKeys() {
    return this.keys.map((key) => this.toStorageKey(key))
  }
  serialize(item: CacheValue) {
    return JSON.stringify(this.deCache(item))
  }
  override saveStorageEntry(key: CacheKey, cached: CacheValue) {
    if (!this.database.isStaging) super.saveStorageEntry(key, cached)
  }
  protected override setValidated(
    key: CacheKey,
    value: StorageValue,
    reason: 'new' | 'update'
  ) {
    if (this.isSkipped(key)) return false
    // Before toCache, which can already change other records.
    return this.database.isCurrent() && super.setValidated(key, value, reason)
  }
  override remove(key: CacheKey, notify = true): CacheValue | undefined {
    if (!this.database.isCurrent()) return undefined
    return super.remove(key, notify)
  }
  /** Install all saved rows before notifying any observers of the transaction. */
  installSaved(id: CacheKey, value: CacheValue | undefined) {
    if (value) this.cache(id, value)
    else this.uncache(id)
    this.cachedEntries = this.cachedValues = undefined
  }
  override clear() {
    this.database.dbMeta.batchEdits(() => super.clear())
  }
  /**
   * Publish a record without saving it: after all related storage writes have
   * succeeded, or in an outdated tab, which can't save.
   */
  publishSaved(id: CacheKey, value: CacheValue) {
    const reason = this.get(id) ? 'update' : 'new'
    this.cache(id, value)
    this.trigger(id, reason, value)
  }
  /**
   * Save a record that a page can't render without. An outdated tab will never
   * save it, so there it only exists in memory.
   */
  setNeeded(key: CacheKey, value: StorageValue) {
    if (this.set(key, value) || !isOutdated()) return
    const valid = this.validate(value, key)
    const cached = valid && this.toCache(valid, key)
    if (cached) this.publishSaved(key, cached)
  }
  /** Unlike `set`, this keeps nothing of a previous record with the same ID. */
  replace(id: CacheKey, value: StorageValue) {
    return this.setValidated(id, value, this.get(id) ? 'update' : 'new')
  }
  /** A reload only finds records whose ID has this prefix. */
  canReload(id: string) {
    return id.startsWith(`${this.goKeySingle}_`)
  }
  protected isUnknownStored(_value: unknown, _id: CacheKey) {
    return false
  }
  hydrate(keys: readonly string[]) {
    const { storage } = this.database
    for (const key of keys) {
      const id = this.toCacheKey(key)
      const raw = storage.getString(key)
      let value: unknown
      if (raw) {
        try {
          value = JSON.parse(raw)
        } catch {
          // Missing and malformed entries both need to be rebuilt or removed.
        }
      }
      if (
        raw !== undefined &&
        value !== undefined &&
        this.isUnknownStored(value, id)
      ) {
        this.skipped.set(key, raw)
        continue
      }
      const valid = this.validate(value, id)
      const cached = valid && this.toCache(valid, id)
      if (cached) this.cache(id, cached)
      const canonical =
        cached === undefined ? undefined : this.serialize(cached)
      if (canonical === raw) continue
      if (canonical === undefined) storage.remove(key)
      else storage.setString(key, canonical)
    }
  }
  exportZOOD(zood: Partial<IZenlessObjectDescription & IZZZDatabase>) {
    const key = this.dataKey
    zood[key] = Object.entries(this.data).map(([id, value]) => ({
      ...this.deCache(value),
      id,
    }))
  }
  override get goKeySingle() {
    const key = this.dataKey
    if (key.endsWith('s'))
      return `${this.database.keyPrefix}_${key.slice(0, -1)}`
    return `${this.database.keyPrefix}_${key}`
  }
}

export class EquipmentDataManager<
  DataKey extends 'discs' | 'wengines',
  CacheValue extends StorageValue,
  StorageValue extends { location: string },
> extends DataManager<string, DataKey, CacheValue, StorageValue> {
  override clear() {
    this.database.dbMeta.batchEdits(() =>
      this.database.generatedBuildList.batchRemovals(() => super.clear())
    )
  }
  // Frozen gear is replaced on edit. Reuse its canonical JSON across full
  // snapshots and slot switches without retaining removed copies.
  protected serialized = new WeakMap<CacheValue, string>()
  override serialize(item: CacheValue) {
    let raw = this.serialized.get(item)
    if (raw === undefined) {
      raw = super.serialize(item)
      this.serialized.set(item, raw)
    }
    return raw
  }
  serializedValue(id: string) {
    const item = this.get(id)
    return item && this.serialize(item)
  }
  override saveStorageEntry(id: string, cached: CacheValue) {
    if (!this.database.isStaging)
      this.database.storage.setString(
        this.toStorageKey(id),
        this.serialize(cached)
      )
  }
  override saveStorage() {
    for (const id of this.keys) this.saveStorageEntry(id, this.get(id)!)
    this.saveSkippedStorage()
  }

  saveImported(id: string, value: StorageValue, reason: 'new' | 'update') {
    return this.setValidated(id, value, reason)
  }

  // Check before toCache, which can move the previous occupant or change a
  // live ID mapping. Only local flag changes may pass on a linked inventory.
  protected override setValidated(
    id: string,
    value: StorageValue,
    reason: 'new' | 'update'
  ) {
    if (!this.database.isCurrent()) return false
    if (!this.database.canEditInventory()) {
      const old = this.storedValue(id)
      if (!old) return false
      const inventory = (item: StorageValue) =>
        JSON.stringify({ ...old, ...item, lock: undefined, trash: undefined })
      if (inventory(old) !== inventory(value)) return false
    }
    // Equipping can also move the previous occupant of the destination.
    if (value.location && value.location !== this.get(id)?.location)
      return this.database.dbMeta.batchEdits(() =>
        super.setValidated(id, value, reason)
      )
    return super.setValidated(id, value, reason)
  }

  // Undo must survive edits such as locking an item, but never a deletion
  // followed by a new item with the same ID and attributes.
  private readonly identities = new Map<string, symbol>()
  override copyFrom(source: this) {
    super.copyFrom(source)
    this.serialized = source.serialized
    for (const id of this.identities.keys())
      if (!this.get(id)) this.identities.delete(id)
  }
  identity(id: string) {
    const current = this.identities.get(id)
    if (current) return current
    const token = Symbol()
    this.identities.set(id, token)
    return token
  }
  /** `keepLink` is for a piece that is stored again with the same ID. */
  override remove(id: string, notify = true, keepLink = false) {
    if (!this.database.isCurrent()) return undefined
    if (!keepLink) this.database.liveImport.forget(id)
    return super.remove(id, notify)
  }
  protected override uncache(id: string) {
    this.identities.delete(id)
    return super.uncache(id)
  }
  storedValue(id: string) {
    const item = this.get(id)
    return item && this.deCache(item)
  }
}
