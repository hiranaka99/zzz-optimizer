import {
  DataManagerBase,
  hydrateRecord,
} from '@genshin-optimizer/common/database'
import type { IZenlessObjectDescription, IZZZDatabase, ZzzDatabase } from '..'
import type { ImportResult } from './exim'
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
  override clear() {
    this.database.dbMeta.batchEdits(() => super.clear())
  }
  hydrate(keys: readonly string[]) {
    for (const key of keys) {
      const id = this.toCacheKey(key)
      hydrateRecord(this.database.storage, key, (value) => {
        const valid = this.validate(value, id)
        const cached = valid && this.toCache(valid, id)
        if (!cached) return undefined
        this.cache(id, cached)
        return this.deCache(cached)
      })
    }
  }
  exportZOOD(zood: Partial<IZenlessObjectDescription & IZZZDatabase>) {
    const key = this.dataKey
    zood[key] = Object.entries(this.data).map(([id, value]) => ({
      ...this.deCache(value),
      id,
    }))
  }
  importZOOD(
    zood: IZenlessObjectDescription & IZZZDatabase,
    _result: ImportResult
  ) {
    const entries = zood[this.dataKey]
    if (entries && Array.isArray(entries))
      entries.forEach((ele) => ele.id && this.set(ele.id, ele))
  }
  override get goKeySingle() {
    const key = this.dataKey
    if (key.endsWith('s'))
      return `${this.database.keyPrefix}_${key.slice(0, -1)}`
    return `${this.database.keyPrefix}_${key}`
  }
}
