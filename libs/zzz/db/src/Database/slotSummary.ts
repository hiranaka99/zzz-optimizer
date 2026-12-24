import type { ZzzDatabase } from './Database'
import { slotAccount } from './liveImport/link'
import { isOutdated } from './outdated'

export type SlotSummary = {
  accountId?: string | undefined
  name: string
  lastEdit: number
  numChar: number
  numDiscs: number
  numWengines: number
}

export function saveSlotSummary(db: ZzzDatabase) {
  const { name, lastEdit } = db.dbMeta.get()
  const summary: SlotSummary = {
    accountId: db.liveImport.accountId,
    name,
    lastEdit,
    numChar: db.chars.size,
    numDiscs: db.discs.size,
    numWengines: db.wengines.size,
  }
  const key = `zzz_extraDatabaseSummary_${db.dbIndex}`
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

export function getSlotSummary(
  databases: ZzzDatabase[],
  index: number
): SlotSummary {
  const raw = localStorage.getItem(`zzz_extraDatabaseSummary_${index + 1}`)
  if (raw) {
    try {
      const summary: SlotSummary = JSON.parse(raw)
      if (
        typeof summary?.name === 'string' &&
        (summary.accountId === undefined ||
          typeof summary.accountId === 'string') &&
        Number.isFinite(summary.lastEdit) &&
        [summary.numChar, summary.numDiscs, summary.numWengines].every(
          (n) => Number.isSafeInteger(n) && n >= 0
        )
      )
        return {
          ...summary,
          accountId: isOutdated()
            ? summary.accountId
            : (slotAccount(index + 1, true) ?? undefined),
        }
    } catch {
      // A damaged summary can be regenerated from its inventory.
    }
  }
  // An outdated tab may be unable to open the inventory.
  if (!(`zzz_extraDatabase_${index + 1}` in localStorage) || isOutdated())
    return {
      name: `Database ${index + 1}`,
      lastEdit: 0,
      numChar: 0,
      numDiscs: 0,
      numWengines: 0,
    }
  // Use the existing migration and validation path once for legacy slots.
  return saveSlotSummary(databases[index])
}
