import { serializeSnapshot } from '@genshin-optimizer/common/database'
import {
  decodeBackupSync,
  gzipTextAsync,
  loadBackupCodec,
} from '@genshin-optimizer/common/util'
import type { IZZZDatabase } from '../Interfaces'
import type { ZzzDatabase } from './Database'
import type { IDBMeta } from './DataEntries'
import { isOutdated } from './outdated'
import { isUntouched } from './untouched'
import { importZOOD } from './upload'

// One copy per slot, from before it was last replaced or deleted. Separate from
// the copy that Live Import makes, and not a prefix of any manager's records. A
// database keeps its slot when it is swapped with the active one, and so does
// its copy.
const prefix = 'zzz_extraDatabaseCopy_'
export const slotCopyKey = (slot: number) => `${prefix}${slot}`

export type SlotCopySummary = {
  date: number
  numChar: number
  numDiscs: number
  numWengines: number
}

/**
 * The copy didn't fit, but the change itself does. Nothing was changed. The
 * player can choose to do it without a copy.
 */
export class CopyNotSavedError extends Error {}
/**
 * The copy is damaged, or from a newer version with another format or items
 * that this one doesn't know. Nothing was changed.
 */
export class CopyUnreadableError extends Error {}

/**
 * The first line of the entry, which tells copies apart. The rest is the
 * exported database, compressed like the copy of Live Import. An entry holds
 * both, so that they are saved together.
 */
export function slotCopyHeader(slot: number): string | undefined {
  return localStorage.getItem(slotCopyKey(slot))?.split('\n', 1)[0]
}

/** Undefined if the header is damaged. */
export function parseSlotCopyHeader(
  header: string
): SlotCopySummary | undefined {
  try {
    const { date, numChar, numDiscs, numWengines } = JSON.parse(header)
    if (
      typeof date === 'number' &&
      Number.isFinite(new Date(date).getTime()) &&
      [numChar, numDiscs, numWengines].every(
        (n) => Number.isSafeInteger(n) && n >= 0
      )
    )
      return { date, numChar, numDiscs, numWengines }
  } catch {
    // The player can still delete it.
  }
  return undefined
}

export async function encodeSlotCopy(db: ZzzDatabase) {
  const summary: SlotCopySummary = {
    date: Date.now(),
    numChar: db.chars.size,
    numDiscs: db.discs.size,
    numWengines: db.wengines.size,
  }
  const content = JSON.stringify(db.exportZOOD())
  return `${JSON.stringify(summary)}\n${await gzipTextAsync(content)}`
}

/** The exported database, or undefined if another copy has taken its place. */
export async function readSlotCopy(slot: number, header: string) {
  await loadBackupCodec()
  if (slotCopyHeader(slot) !== header) return undefined
  const raw = localStorage.getItem(slotCopyKey(slot))!
  try {
    const content = JSON.parse(decodeBackupSync(raw.slice(header.length + 1)))
    if (content?.format === 'ZOD') return content as IZZZDatabase
  } catch (cause) {
    throw new CopyUnreadableError(undefined, { cause })
  }
  throw new CopyUnreadableError()
}

const listeners = new Set<() => void>()
/** Called when this tab deletes a copy or another tab changes one. */
export function followSlotCopies(callback: () => void) {
  const sync = ({ key }: StorageEvent) => {
    if (key === null || key.startsWith(prefix)) callback()
  }
  listeners.add(callback)
  window.addEventListener('storage', sync)
  return () => {
    listeners.delete(callback)
    window.removeEventListener('storage', sync)
  }
}

/** False if another copy than the one with this header is stored now. */
export function deleteSlotCopy(slot: number, header: string) {
  const deletes = !isOutdated() && slotCopyHeader(slot) === header
  if (deletes) localStorage.removeItem(slotCopyKey(slot))
  for (const notify of listeners) notify()
  return deletes
}

/**
 * This slot's saved copy as a database for `replaceWith`, or undefined if
 * another copy than the one with this header is stored now.
 */
export async function openCopy(db: ZzzDatabase, header: string) {
  const copy = await readSlotCopy(db.dbIndex, header)
  if (!copy) return undefined
  // Unlike a preview, it takes nothing from this slot, which a restore
  // replaces as a whole.
  const staged = db.createStaging()
  try {
    const { discs, wengines, characters } = importZOOD(
      staged,
      copy,
      false,
      false
    )
    // An upload leaves these out, but a restore must bring back everything.
    if ([discs, wengines, characters].some(({ invalid }) => invalid.length))
      throw new Error('The copy has gear or Agents that are unknown')
    // Uploads count as an edit, but this only brings back the last one.
    const meta = copy[staged.dbMeta.dataKey] as Partial<IDBMeta> | undefined
    if (meta?.lastEdit) staged.dbMeta.set({ lastEdit: meta.lastEdit })
  } catch (cause) {
    throw new CopyUnreadableError(undefined, { cause })
  }
  return staged
}

/**
 * Transfer this slot to an upload preview or an opened copy, without saving
 * the discarded DB. What it held becomes its copy in the same transaction,
 * unless it was empty. Throws a `CopyNotSavedError` if only the copy can't be
 * saved. `withoutCopy` then also removes an older copy, which would no longer
 * be from before the last change.
 */
export async function replaceWith(
  db: ZzzDatabase,
  next: ZzzDatabase,
  active: ZzzDatabase = db,
  options: { signal?: AbortSignal; withoutCopy?: boolean } = {}
) {
  if (next === db || next.dbIndex !== db.dbIndex) return false
  return replaceSlot(db, next, active, options)
}

/**
 * Empty this slot in the same way as `replaceWith`, also while Live Import
 * manages it. The account link goes too. Returns the empty database, or
 * false if another change came first.
 */
export async function deleteData(
  db: ZzzDatabase,
  active: ZzzDatabase = db,
  options: { withoutCopy?: boolean } = {}
) {
  const next = db.createStaging()
  next.dbMeta.set({ lastEdit: Date.now() })
  const saved = await replaceSlot(db, next, active, {
    ...options,
    deletes: true,
  })
  return saved && next
}

async function replaceSlot(
  db: ZzzDatabase,
  next: ZzzDatabase,
  active: ZzzDatabase,
  {
    signal,
    withoutCopy = false,
    deletes = false,
  }: { signal?: AbortSignal; withoutCopy?: boolean; deletes?: boolean }
) {
  const canReplace = () =>
    deletes ? active.isCurrent() : active.canEditInventory(db)
  if (!canReplace()) return false
  const revision = localStorage.getItem('zzz_databaseRevision')
  const storage = db.storage
  const snapshot = next.snapshot()
  const keepsOldCopy = isUntouched(db)
  const [compressed, copy] = await Promise.all([
    gzipTextAsync(serializeSnapshot(snapshot)),
    keepsOldCopy || withoutCopy ? undefined : encodeSlotCopy(db),
  ])
  if (
    signal?.aborted ||
    storage !== db.storage ||
    !canReplace() ||
    !db.isCurrent() ||
    revision !== localStorage.getItem('zzz_databaseRevision')
  )
    return false
  const outcome = db.commitReplacement(next, snapshot, compressed, {
    active,
    copyKey: slotCopyKey(db.dbIndex),
    copy,
    removeOldCopy: withoutCopy && !keepsOldCopy,
    deletes,
  })
  if (outcome.status === 'copy-not-saved')
    throw new CopyNotSavedError(undefined, { cause: outcome.cause })
  return outcome.status === 'committed'
}
