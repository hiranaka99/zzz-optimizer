import {
  decodeBackupSync,
  loadBackupCodec,
} from '@genshin-optimizer/common/util'
import type { ZzzDatabase } from '../Database'
import { isOutdated } from '../outdated'
import {
  backupKey,
  header,
  type IdPatch,
  idsKey,
  type Link,
  linkKey,
  patchKey,
  readLink,
  removalKey,
  withSlotAccount,
} from './link'
import type { Reconciliation } from './reconciliation'

let Reconciler: typeof Reconciliation | undefined

// Slot persistence and inventory locks work even when Live Import is off.
// Load the synchronous review/commit implementation before opening a socket.
export async function loadLiveImport() {
  const [module] = await Promise.all([
    import('./reconciliation.js'),
    loadBackupCodec(),
  ])
  Reconciler = module.Reconciliation
}

export class LiveImport {
  private link: Link | undefined
  private readonly remoteIds = new Map<string, string>()
  private readonly localIds = new Map<string, string>()
  // A local edit appends only the removed remote IDs. Keep the last committed
  // link intact for optimistic storage checks until the next live sync.
  private removals: string[][] = []
  // Keep only the fact that this slot has held another inventory. No
  // account or item IDs survive unlinking, including in slot backups.
  private unlinked: 'unlinked' | undefined
  constructor(
    private db: ZzzDatabase,
    private clone: (incremental?: boolean) => ZzzDatabase
  ) {
    if (db.storage.getString(linkKey) === '"unlinked"')
      this.unlinked = 'unlinked'
    const link = readLink(db.storage)
    if (link?.slot === db.dbIndex) {
      const removals: string[][] = []
      for (;;) {
        const ids = db.storage.get(removalKey(removals.length))
        if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string'))
          break
        removals.push(ids)
      }
      this.setLink(link, removals)
    }
  }
  get accountId() {
    return this.link?.accountId
  }
  get hasBackup() {
    return !!this.db.storage.getString(backupKey(this.db.dbIndex))
  }
  clearBackup(slot = this.db.dbIndex) {
    this.db.storage.remove(backupKey(slot))
  }
  backupJSON() {
    // Even reading a value that this version can't parse would remove it.
    if (isOutdated()) return undefined
    const raw = this.db.storage.get(backupKey(this.db.dbIndex))
    if (typeof raw === 'string') return decodeBackupSync(raw)
    return undefined
  }
  private setLink(link?: Link, removals: string[][] = []) {
    this.link = link
    this.removals = removals
    this.remoteIds.clear()
    this.localIds.clear()
    this.forgotten.clear()
    if (!link) return
    this.updateIds(link.ids)
    for (const patch of link.patches) this.updateIds(patch)
    for (const ids of removals) for (const id of ids) this.removeId(id)
  }
  private removeId(remote: string) {
    const local = this.localIds.get(remote)
    if (local) this.remoteIds.delete(local)
    this.localIds.delete(remote)
  }
  private updateIds(patch: IdPatch) {
    for (const remote in patch) {
      const local = patch[remote]
      if (!local) this.removeId(remote)
      else {
        this.localIds.set(remote, local)
        this.remoteIds.set(local, remote)
      }
    }
  }
  get removalKeys() {
    return [
      ...this.removals.map((_, i) => removalKey(i)),
      ...(this.link?.patches.map((_, i) => patchKey(i)) ?? []),
    ]
  }
  copyFrom(source: LiveImport) {
    this.unlinked = source.unlinked
    this.setLink(
      source.link?.slot === this.db.dbIndex
        ? { ...source.link, patches: source.link.patches.slice() }
        : undefined,
      source.link?.slot === this.db.dbIndex ? source.removals.slice() : []
    )
  }
  /** Local IDs are reusable immediately after a manual deletion. */
  forget(localId: string) {
    if (!this.link) return
    const remote = this.remoteIds.get(localId)
    if (!remote) return
    this.forgotten.add(remote)
    this.db.notifyStore(this.flushForgotten)
  }
  private readonly forgotten = new Set<string>()
  private flushForgotten = () => {
    if (!this.link) return
    const ids = [...this.forgotten]
    try {
      this.db.storage.set(removalKey(this.removals.length), ids)
      this.removals.push(ids)
      for (const remote of ids) this.removeId(remote)
    } finally {
      this.forgotten.clear()
    }
  }
  // Slot backups and swaps include the link. ZOD exports never do.
  saveStorage() {
    if (this.link) {
      this.db.storage.set(linkKey, header(this.link))
      if (!this.link.legacy) this.db.storage.set(idsKey, this.link.ids)
      this.link.patches.forEach((patch, i) =>
        this.db.storage.set(patchKey(i), patch)
      )
      this.removals.forEach((ids, i) => this.db.storage.set(removalKey(i), ids))
    } else if (this.unlinked) this.db.storage.set(linkKey, this.unlinked)
  }
  clearStorage() {
    this.cancel()
    const { storage, dbIndex } = this.db
    withSlotAccount(storage, dbIndex, undefined, () => storage.remove(linkKey))
    storage.remove(idsKey)
    for (const key of this.removalKeys) this.db.storage.remove(key)
  }
  reset() {
    this.clearStorage()
    this.clearBackup()
    this.setLink(undefined)
    this.unlinked = undefined
  }
  unlink() {
    this.cancel()
    if (!this.link || !this.db.isCurrent()) return
    const { storage, dbIndex } = this.db
    withSlotAccount(storage, dbIndex, undefined, () =>
      storage.set(linkKey, 'unlinked')
    )
    storage.remove(idsKey)
    for (const key of this.removalKeys) this.db.storage.remove(key)
    this.unlinked = 'unlinked'
    this.setLink(undefined)
    // Schedule a slot backup without changing the inventory's edit date.
    this.db.dbMeta.trigger('update', this.db.dbMeta.get())
  }

  private session?: Reconciliation
  private get sync() {
    if (!Reconciler) throw Error('Load Live Import before processing frames')
    return (this.session ??= new Reconciler(this.db, this.clone, () => ({
      link: this.link,
      unlinked: this.unlinked,
      removals: this.removals,
      remoteIds: this.remoteIds,
      localIds: this.localIds,
      publish: (next, patch) => {
        if (patch) {
          this.link = next
          this.updateIds(patch)
        } else {
          this.unlinked = undefined
          this.setLink(next)
        }
      },
    })))
  }
  cancel() {
    this.session?.cancel()
  }
  /**
   * The keys in a snapshot that this version doesn't know. Undefined if the
   * data is broken. The catalog check loads with the reconciler, not at startup.
   */
  unknownItems(...args: Parameters<Reconciliation['unknownItems']>) {
    return this.sync.unknownItems(...args)
  }
  preview(...args: Parameters<Reconciliation['preview']>) {
    return this.sync.preview(...args)
  }
  apply(...args: Parameters<Reconciliation['apply']>) {
    return this.sync.apply(...args)
  }
  applyDelta(...args: Parameters<Reconciliation['applyDelta']>) {
    return this.sync.applyDelta(...args)
  }
}
