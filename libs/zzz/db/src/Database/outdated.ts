import { DBLocalStorage } from '@genshin-optimizer/common/database'
import { currentDBVersion } from './migrate'

// For the whole tab, not per database: a newer version of the app has taken
// over every slot. Final until a reload, even if the stored version drops
// again, since only a reload can bring this tab the newer version.
let outdated = false
const listeners = new Set<() => void>()

function storedVersion() {
  try {
    return new DBLocalStorage(localStorage).getDBVersion()
  } catch {
    // The browser blocks the storage. Opening the database reports that.
    return 0
  }
}

/**
 * Whether a newer version of the app saved the databases in a format that this
 * one doesn't know. Reads storage each time, since the other tab's storage
 * event can arrive late or never. The first call that finds a newer version
 * also notifies the listeners. `ZzzDatabase.isCurrent` says which of the two a
 * write has to check. Show no error for a refused write when this is true: the
 * app already says why nothing is saved.
 */
export function isOutdated() {
  if (!outdated && storedVersion() > currentDBVersion) {
    outdated = true
    // A write can be refused while React renders.
    queueMicrotask(() => {
      for (const notify of listeners) notify()
    })
  }
  return outdated
}

export function followOutdated(callback: () => void) {
  listeners.add(callback)
  return () => {
    listeners.delete(callback)
  }
}
