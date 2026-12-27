import {
  DBLocalStorage,
  type DBStorage,
  loadJsonOrB64GzipFromStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import { isOutdated } from '../outdated'
import { revisionKey, slotBackupKey } from '../slotKeys'

export const linkKey = 'zzz_liveImport'
export const idsKey = 'zzz_liveImport_ids'
export const patchKey = (index: number) => `${idsKey}_${index}`
export const removalKey = (index: number) => `${linkKey}_removed_${index}`
// Independent of the rotating active-slot backup, which follows live edits.
export const preSyncKey = (slot: number) => `zzzLiveImportBackup_${slot}`

export type IdPatch = Record<string, string | null>
const accountKey = (slot: number) => `zzz_slotAccount_${slot}`

export type Link = {
  slot: 1 | 2 | 3 | 4
  accountId: string
  runId: string
  captureSession: number
  seq: number
  mirror?: true
  ids: Record<string, string>
  patches: IdPatch[]
  legacy?: true
}

export function header(
  { ids, legacy, patches, mirror, ...cursor }: Link,
  append = false
) {
  // Keep the original layout for optimistic checks and slot transfers until
  // the next successful sync migrates both keys in the same transaction.
  const count = patches.length + Number(append)
  return {
    ...cursor,
    ...(legacy && { ids }),
    ...(mirror && { mirror }),
    ...(count && { count }),
  }
}

function validIds(ids: IdPatch, patch = false) {
  if (!ids || typeof ids !== 'object' || Array.isArray(ids)) return false
  for (const id in ids) {
    if (!/^(disc|wengine):[1-9]\d*$/.test(id)) return false
    if (patch && ids[id] === null) continue
    if (typeof ids[id] !== 'string' || !ids[id]) return false
  }
  return true
}

export function readLink(storage: DBStorage): Link | undefined {
  const raw = storage.get(linkKey)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return
  const { slot, accountId, runId, captureSession, seq, mirror, count = 0 } = raw
  if (
    ![1, 2, 3, 4].includes(slot) ||
    typeof accountId !== 'string' ||
    !accountId ||
    typeof runId !== 'string' ||
    !runId ||
    !Number.isSafeInteger(captureSession) ||
    captureSession < 1 ||
    !Number.isSafeInteger(seq) ||
    seq < 1 ||
    !Number.isSafeInteger(count) ||
    count < 0 ||
    count >= seq ||
    (mirror !== undefined && mirror !== true)
  )
    return
  const legacy = 'ids' in raw
  const ids = legacy ? raw.ids : storage.get(idsKey)
  if (!validIds(ids)) return
  const patches: IdPatch[] = []
  for (let i = 0; i < count; i++) {
    const patch = storage.get(patchKey(i))
    if (!validIds(patch, true)) return
    patches.push(patch)
  }
  return {
    slot,
    accountId,
    runId,
    captureSession,
    seq,
    ids,
    patches,
    ...(mirror && { mirror }),
    ...(legacy && { legacy: true as const }),
  }
}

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
  const backup = slotBackupKey(slot)
  if (!(backup in localStorage)) return
  // Even reading a value that this version can't parse would remove it.
  if (isOutdated()) return null
  const storage = new DBLocalStorage(localStorage)
  const key = accountKey(slot)
  const value = storage.get(key)
  if (value === null) return
  if (typeof value === 'string' && value) return value
  if (!migrate) return null
  // Pre-index backups have no trustworthy summary. Decode once, validating
  // just the link without constructing managers or rewriting the backup.
  const revision = localStorage.getItem(revisionKey)
  try {
    const snapshot = loadJsonOrB64GzipFromStorage(backup)
    const link = readLink(new SandboxStorage(snapshot))
    const accountId = link?.slot === slot ? link.accountId : undefined
    if (
      revision !== localStorage.getItem(revisionKey) ||
      storage.get(key) !== value
    )
      return null
    storage.set(key, accountId ?? null)
    return accountId
  } catch {
    return null
  }
}
