import { deepFreeze } from '@genshin-optimizer/common/util'
import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import type { IZenlessObjectDescription, IZZZDatabase } from '../../Interfaces'
import type { ZzzDatabase } from '../Database'
import { DataEntry } from '../DataEntry'
import type { ImportResult } from '../exim'

const characterKeys = new Set<string>(allCharacterKeys)

export type IDBMeta = {
  name: string
  lastEdit: number
  optCharKey?: CharacterKey | undefined
}

export class DBMetaEntry extends DataEntry<
  'dbMeta',
  'dbMeta',
  IDBMeta,
  IDBMeta
> {
  constructor(database: ZzzDatabase, initial?: IDBMeta) {
    super(
      database,
      'dbMeta',
      (db) => ({ name: `Database ${db.dbIndex}`, lastEdit: 0 }),
      'dbMeta',
      initial
    )
  }
  override validate(obj: unknown): IDBMeta | undefined {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return undefined
    const { name, lastEdit, optCharKey } = obj as Partial<IDBMeta>
    const meta: IDBMeta = {
      name:
        typeof name === 'string' ? name : `Database ${this.database.dbIndex}`,
      lastEdit:
        typeof lastEdit === 'number' && Number.isFinite(lastEdit)
          ? lastEdit
          : 0,
    }
    if ('optCharKey' in obj)
      meta.optCharKey =
        optCharKey && characterKeys.has(optCharKey) ? optCharKey : undefined
    return meta
  }

  private batch: { edited?: boolean; patch?: Partial<IDBMeta> } | undefined

  batchEdits<T>(edit: () => T): T {
    if (this.batch) return edit()
    return this.database.batchNotifications(() => {
      this.batch = {}
      try {
        return edit()
      } finally {
        const { edited, patch } = this.batch
        this.batch = undefined
        if (edited) this.set({ ...patch, lastEdit: Date.now() })
        else if (patch) this.set(patch)
      }
    })
  }
  markEdited() {
    if (this.batch) this.batch.edited = true
    else this.set({ lastEdit: Date.now() })
  }
  /** The equipment transaction saved this timestamp alongside the gear. */
  publishSavedEdit(meta: IDBMeta, notify: () => void) {
    this.database.batchNotifications(() => {
      const previous = this.batch
      this.batch = {}
      this.data = meta
      try {
        notify()
        this.trigger('update', meta)
      } finally {
        this.batch = previous
      }
    })
  }
  /** Brings in another tab's last-used Agent without reloading the slot. */
  syncOptCharKey() {
    if (!this.database.isCurrent()) return
    const raw = this.database.storage.getString(this.toStorageKey())
    if (!raw) return
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      return
    }
    const valid = this.validate(parsed)
    if (!valid || valid.optCharKey === this.data.optCharKey) return
    const next = this.toCache({
      ...this.deCache(this.data),
      optCharKey: valid.optCharKey,
    })
    if (!next) return
    deepFreeze(next)
    this.data = next
    this.trigger('update', next)
  }
  override importZOOD(
    zoodDb: IZZZDatabase & IZenlessObjectDescription,
    _result: ImportResult
  ): void {
    const data = zoodDb[this.dataKey]
    if (data) {
      // Don't copy over lastEdit data
      const { lastEdit, ...rest } = data as IDBMeta
      if (this.batch) this.batch.patch = rest
      else this.set(rest)
    }
  }
}
