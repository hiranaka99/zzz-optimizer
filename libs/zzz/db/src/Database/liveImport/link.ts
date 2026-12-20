import {
  DBLocalStorage,
  type DBStorage,
  loadJsonOrB64GzipFromStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import { z } from 'zod'

export const linkKey = 'zzz_liveImport'
const accountKey = (slot: number) => `zzz_slotAccount_${slot}`

export const linkSchema = z.object({
  slot: z.literal([1, 2, 3, 4]),
  accountId: z.string().min(1),
  runId: z.string().min(1),
  captureSession: z.int().positive(),
  seq: z.int().positive(),
  ids: z.record(
    z.string().regex(/^(disc|wengine):[1-9]\d*$/),
    z.string().min(1)
  ),
  mirror: z.literal(true).optional(),
})
export type Link = z.infer<typeof linkSchema>

// Only a live store or a successful backup publishes account ownership.
// Sandbox previews, including abandoned uploads, cannot change it.
export function withSlotAccount(
  storage: DBStorage,
  slot: number,
  accountId: string | undefined,
  save: () => void
) {
  if (!(storage instanceof DBLocalStorage)) return save()
  const key = accountKey(slot)
  const previous = storage.getString(key)
  const value = JSON.stringify(accountId ?? null)
  if (previous === value) return save()
  storage.setString(key, value)
  try {
    save()
  } catch (error) {
    if (storage.getString(key) === value) {
      if (previous === undefined) storage.remove(key)
      else storage.setString(key, previous)
    }
    throw error
  }
}

// null means ownership is unknown. A failed migration must never allow a
// second link, and socket callbacks must never decode a backup.
export function slotAccount(
  slot: number,
  migrate = false
): string | null | undefined {
  const backup = `zzz_extraDatabase_${slot}`
  if (!(backup in localStorage)) return
  const storage = new DBLocalStorage(localStorage)
  const key = accountKey(slot)
  const value = storage.get(key)
  if (value === null) return
  if (typeof value === 'string' && value) return value
  if (!migrate) return null
  // Pre-index backups have no trustworthy summary. Decode once, validating
  // just the link without constructing managers or rewriting the backup.
  const revision = localStorage.getItem('zzz_databaseRevision')
  try {
    const snapshot = loadJsonOrB64GzipFromStorage(backup)
    const raw = new SandboxStorage(snapshot).get(linkKey)
    const link = linkSchema.safeParse(raw).data
    const accountId = link?.slot === slot ? link.accountId : undefined
    if (
      revision !== localStorage.getItem('zzz_databaseRevision') ||
      storage.get(key) !== value
    )
      return null
    storage.set(key, accountId ?? null)
    return accountId
  } catch {
    return null
  }
}
