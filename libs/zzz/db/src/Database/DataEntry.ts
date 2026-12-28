import { DataEntryBase } from '@genshin-optimizer/common/database'
import { deepFreeze } from '@genshin-optimizer/common/util'
import type { IZenlessObjectDescription, IZZZDatabase } from '../Interfaces'
import type { ZzzDatabase } from './Database'

export class DataEntry<
  Key extends string,
  Value,
  Stored = Value,
> extends DataEntryBase<Key, Key, Value, Stored, ZzzDatabase> {
  constructor(
    database: ZzzDatabase,
    key: Key,
    init: (db: ZzzDatabase) => Stored,
    initial?: Value
  ) {
    super(database, key, init, key, initial)
  }
  override set(
    value: Partial<Stored> | ((v: Stored) => Partial<Stored> | undefined)
  ) {
    // A cached patch must never write an older generation back to the live slot.
    return this.database.isCurrent() && super.set(value)
  }
  /**
   * Unlike `set`, drops what is left out. False if nothing changed, and a
   * failed write throws before anything does.
   */
  replace(value: Value) {
    if (!this.database.isCurrent()) return false
    const key = this.toStorageKey()
    const stored = JSON.stringify(this.deCache(value))
    if (stored === JSON.stringify(this.deCache(this.data))) return false
    this.database.storage.setString(key, stored)
    this.data = deepFreeze(value)
    this.trigger('update', value)
    return true
  }
  override clear() {
    if (this.database.isCurrent()) super.clear()
  }
  exportZOOD(zoodDb: IZZZDatabase) {
    zoodDb[this.dataKey] = this.data
  }
  importZOOD(
    zoodDb: IZenlessObjectDescription & { [k in Key]?: Partial<Stored> }
  ) {
    const data = zoodDb[this.dataKey]
    if (data) this.set(data)
  }
  override toStorageKey(): string {
    return `${this.database.keyPrefix}_${this.key}`
  }
}
