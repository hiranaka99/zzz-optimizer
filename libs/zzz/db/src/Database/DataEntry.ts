import { DataEntryBase } from '@genshin-optimizer/common/database'
import type { IZenlessObjectDescription, IZZZDatabase } from '../Interfaces'
import type { ZzzDatabase } from './Database'

export class DataEntry<Key extends string, Value> extends DataEntryBase<
  Key,
  Key,
  Value,
  Value,
  ZzzDatabase
> {
  constructor(
    database: ZzzDatabase,
    key: Key,
    init: (db: ZzzDatabase) => Value,
    initial?: Value
  ) {
    super(database, key, init, key, initial)
  }
  override set(
    value: Partial<Value> | ((v: Value) => Partial<Value> | undefined)
  ) {
    // A cached patch must never write an older generation back to the live slot.
    return this.database.isCurrent() && super.set(value)
  }
  override clear() {
    if (this.database.isCurrent()) super.clear()
  }
  exportZOOD(zoodDb: IZZZDatabase) {
    zoodDb[this.dataKey] = this.data
  }
  importZOOD(
    zoodDb: IZenlessObjectDescription & { [k in Key]?: Partial<Value> }
  ) {
    const data = zoodDb[this.dataKey]
    if (data) this.set(data)
  }
  override toStorageKey(): string {
    return `${this.database.keyPrefix}_${this.key}`
  }
}
