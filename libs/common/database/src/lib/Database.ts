import type { DBStorage } from './DBStorage'

export class Database {
  storage: DBStorage
  constructor(storage: DBStorage) {
    this.storage = storage
  }
  private pending: Set<() => void> | undefined
  batchNotifications<T>(edit: () => T): T {
    if (this.pending) return edit()
    const pending = (this.pending = new Set<() => void>())
    try {
      return edit()
    } finally {
      this.pending = undefined
      for (const publish of pending) publish()
    }
  }
  notifyStore(publish: () => void) {
    if (this.pending) this.pending.add(publish)
    else publish()
  }
  async toExtraLocalDB() {
    return false
  }
}
