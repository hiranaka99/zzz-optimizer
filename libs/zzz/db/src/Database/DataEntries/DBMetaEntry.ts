import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import { z } from 'zod'
import type { IZenlessObjectDescription, IZZZDatabase } from '../../Interfaces'
import type { ZzzDatabase } from '../Database'
import { DataEntry } from '../DataEntry'
import type { ImportResult } from '../exim'

const dbMetaSchema = z.object({
  name: z.string().optional().catch(undefined),
  lastEdit: z.number().catch(0),
  optCharKey: z.enum(allCharacterKeys).optional().catch(undefined),
})

export type IDBMeta = z.infer<typeof dbMetaSchema> & { name: string }

export class DBMetaEntry extends DataEntry<
  'dbMeta',
  'dbMeta',
  IDBMeta,
  IDBMeta
> {
  constructor(database: ZzzDatabase) {
    super(
      database,
      'dbMeta',
      (db) => ({ name: `Database ${db.dbIndex}`, lastEdit: 0 }),
      'dbMeta'
    )
  }
  override validate(obj: unknown): IDBMeta | undefined {
    const result = dbMetaSchema.safeParse(obj)
    if (!result.success) return undefined
    const { name, ...rest } = result.data
    return { name: name ?? `Database ${this.database.dbIndex}`, ...rest }
  }

  private batch?: { edited?: boolean; patch?: Partial<IDBMeta> }

  batchEdits<T>(edit: () => T): T {
    if (this.batch) return edit()
    this.batch = {}
    try {
      return edit()
    } finally {
      const { edited, patch } = this.batch
      this.batch = undefined
      if (edited) this.set({ ...patch, lastEdit: Date.now() })
      else if (patch) this.set(patch)
    }
  }
  markEdited() {
    if (this.batch) this.batch.edited = true
    else this.set({ lastEdit: Date.now() })
  }
  /** The equipment transaction saved this timestamp alongside the gear. */
  publishSavedEdit(meta: IDBMeta, notify: () => void) {
    const previous = this.batch
    this.batch = {}
    this.data = meta
    try {
      notify()
      this.trigger('update', meta)
    } finally {
      this.batch = previous
    }
  }
  override clear() {
    if (this.batch)
      this.batch.patch = { ...this.init(this.database), optCharKey: undefined }
    else super.clear()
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
