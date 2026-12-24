import {
  decodeBackupSync,
  gzipTextAsync,
  loadBackupCodec,
} from '@genshin-optimizer/common/util'
import type { IZZZDatabase } from '../Interfaces'
import type { ZzzDatabase } from './Database'
import { isOutdated } from './outdated'

// One copy per slot, from before it was last replaced or deleted. Separate from
// the copy that Live Import makes, and not a prefix of any manager's records. A
// database keeps its slot when it is swapped with the active one, and so does
// its copy.
const prefix = 'zzz_extraDatabaseCopy_'
const copyKey = (slot: number) => `${prefix}${slot}`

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
  return localStorage.getItem(copyKey(slot))?.split('\n', 1)[0]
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
  const raw = localStorage.getItem(copyKey(slot))!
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
  const isCurrent = !isOutdated() && slotCopyHeader(slot) === header
  if (isCurrent) localStorage.removeItem(copyKey(slot))
  for (const notify of listeners) notify()
  return isCurrent
}

/** Part of a transaction. An undefined `value` removes the entry. */
export function writeEntry(
  key: string,
  value: string | undefined,
  undo: (() => void)[]
) {
  function write(value: string | undefined) {
    if (value === undefined) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  }
  const old = localStorage.getItem(key) ?? undefined
  if (old === value) return
  write(value)
  undo.push(() => write(old))
}

export function writeSlotCopy(
  slot: number,
  entry: string | undefined,
  undo: (() => void)[]
) {
  writeEntry(copyKey(slot), entry, undo)
}
