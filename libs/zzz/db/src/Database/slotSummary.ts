import type { ZzzDatabase } from './Database'
import { slotAccount } from './liveImport/link'
import { isOutdated } from './outdated'
import { slotBackupKey, slotSummaryKey } from './slotKeys'

export type SlotSummary = {
  accountId?: string
  name: string
  lastEdit: number
  numChar: number
  numDiscs: number
  numWengines: number
  // Left out while there are none.
  numItems?: number
  numBangboo?: number
  numPulls?: number
}

export function saveSlotSummary(db: ZzzDatabase) {
  const { name, lastEdit } = db.dbMeta.get()
  const { items, bangboo } = db.accountData.get()
  const summary: SlotSummary = {
    accountId: db.liveImport.accountId,
    name,
    lastEdit,
    numChar: db.chars.size,
    numDiscs: db.discs.size,
    numWengines: db.wengines.size,
    numItems: items?.length || undefined,
    numBangboo: bangboo?.length || undefined,
    numPulls: db.pullHistory.get().pulls.length || undefined,
  }
  const key = slotSummaryKey(db.dbIndex)
  const value = JSON.stringify(summary)
  if (!isOutdated() && localStorage.getItem(key) !== value) {
    try {
      localStorage.setItem(key, value)
    } catch {
      // The backup takes precedence if there isn't room for the cache.
      localStorage.removeItem(key)
    }
  }
  return summary
}

function readSlotSummary(slot: number): SlotSummary | undefined {
  const raw = localStorage.getItem(slotSummaryKey(slot))
  if (!raw) return undefined
  try {
    const summary: SlotSummary = JSON.parse(raw)
    if (
      typeof summary?.name === 'string' &&
      (summary.accountId === undefined ||
        typeof summary.accountId === 'string') &&
      Number.isFinite(summary.lastEdit) &&
      [
        summary.numChar,
        summary.numDiscs,
        summary.numWengines,
        summary.numItems ?? 0,
        summary.numBangboo ?? 0,
        summary.numPulls ?? 0,
      ].every((n) => Number.isSafeInteger(n) && n >= 0)
    )
      return summary
  } catch {
    // A damaged summary can be regenerated from its inventory.
  }
  return undefined
}

export function getSlotSummary(
  databases: ZzzDatabase[],
  index: number
): SlotSummary {
  const slot = index + 1
  const saved = readSlotSummary(slot)
  const empty = {
    name: `Database ${slot}`,
    lastEdit: 0,
    numChar: 0,
    numDiscs: 0,
    numWengines: 0,
  }
  // An outdated tab may be unable to open the inventory or read its account.
  if (isOutdated()) return saved ?? empty
  if (saved)
    return { ...saved, accountId: slotAccount(slot, true) ?? undefined }
  if (!(slotBackupKey(slot) in localStorage)) return empty
  // Use the existing migration and validation path once for legacy slots.
  return saveSlotSummary(databases[index])
}
