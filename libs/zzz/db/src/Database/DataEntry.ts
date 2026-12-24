import { DataEntryBase } from '@genshin-optimizer/common/database'
import type { IZenlessObjectDescription, IZZZDatabase } from '../Interfaces'
import type { ZzzDatabase } from './Database'
import type { ImportResult } from './exim'

export class DataEntry<
  Key extends string,
  ZOKey extends string,
  CacheValue,
  StorageValue,
> extends DataEntryBase<Key, ZOKey, CacheValue, StorageValue, ZzzDatabase> {
  override set(
    value:
      | Partial<StorageValue>
      | ((v: StorageValue) => Partial<StorageValue> | undefined)
  ) {
    // A cached patch must never write an older generation back to the live slot.
    return this.database.isCurrent() && super.set(value)
  }
  override clear() {
    if (this.database.isCurrent()) super.clear()
  }
  exportZOOD(zoodDb: Partial<IZZZDatabase & IZenlessObjectDescription>) {
    zoodDb[this.dataKey] = this.data
  }
  importZOOD(
    zoodDb: IZenlessObjectDescription &
      IZZZDatabase & { [k in ZOKey]?: Partial<StorageValue> | never },
    _result: ImportResult
  ) {
    const data = zoodDb[this.dataKey]
    if (data) this.set(data)
  }
  override toStorageKey(): string {
    return `${this.database.keyPrefix}_${this.key}`
  }
}
