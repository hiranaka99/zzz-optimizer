import { compressToB64Gzip } from '@genshin-optimizer/common/util'
import type { ZzzDatabase } from '../Database'
import type { DataManager } from '../DataManager'
import {
  header,
  type IdPatch,
  idsKey,
  type Link,
  linkKey,
  patchKey,
  withSlotAccount,
} from './link'

export const removalKey = (index: number) => `${linkKey}_removed_${index}`
// Independent of the rotating active-slot backup, which follows live edits.
export const backupKey = (slot: number) => `zzzLiveImportBackup_${slot}`

// As in buildEquip, publish only after saving all changed rows. A character
// can have a cache-only equipment change even when its stored skills match.
export function commitInventory(
  db: ZzzDatabase,
  staged: ZzzDatabase,
  previous: Link | 'unlinked' | undefined,
  removals: readonly string[][],
  link: Link,
  replay: boolean,
  backUpFirst: boolean,
  publish: () => void,
  incremental?: IdPatch
) {
  const install: (() => void)[] = []
  const notify: (() => void)[] = []
  const records = new Map<string, string>()
  const writes = new Map<string, unknown>()
  const expected = new Map<string, string | undefined>()
  function collect<K extends string, D extends string, V extends S, S>(
    current: DataManager<K, D, V, S>,
    next: DataManager<K, D, V, S>
  ) {
    const keys = incremental
      ? next.keys
      : new Set([...current.keys, ...next.keys])
    for (const id of keys) {
      const before = current.get(id)
      const after = next.get(id)
      if (before === after) continue
      const key = current.toStorageKey(id)
      expected.set(key, before && current.serialize(before))
      if (after) records.set(key, current.serialize(after))
      else writes.set(key, undefined)
      install.push(() => current.installSaved(id, after))
      notify.push(() => {
        current.trigger(
          id,
          !after ? 'remove' : before ? 'update' : 'new',
          after ?? before
        )
        if (!after) delete current.listeners[id]
      })
    }
  }
  collect(db.chars, staged.chars)
  collect(db.discs, staged.discs)
  collect(db.wengines, staged.wengines)
  collect(db.generatedBuildList, staged.generatedBuildList)
  writes.set(db.dbMeta.toStorageKey(), staged.dbMeta.get())
  expected.set(db.dbMeta.toStorageKey(), JSON.stringify(db.dbMeta.get()))
  const old = typeof previous === 'object' ? previous : undefined
  expected.set(linkKey, JSON.stringify(old ? header(old) : previous))
  // Only additions and removals need mapping writes. Fold the journal back
  // into the base map at the next complete sync.
  const append = !!incremental && !!Object.keys(incremental).length
  if (!incremental) {
    expected.set(idsKey, JSON.stringify(old?.legacy ? undefined : old?.ids))
    writes.set(idsKey, link.ids)
    old?.patches.forEach((patch, i) => {
      expected.set(patchKey(i), JSON.stringify(patch))
      writes.set(patchKey(i), undefined)
    })
  } else if (append) {
    const key = patchKey(link.patches.length)
    expected.set(key, undefined)
    writes.set(key, incremental)
  }
  // Fold pending local deletions into the new link in this same transaction.
  removals.forEach((ids, i) => {
    expected.set(removalKey(i), JSON.stringify(ids))
    writes.set(removalKey(i), undefined)
  })
  expected.set(removalKey(removals.length), undefined)
  writes.set(linkKey, header(link, append))
  const undo: (() => void)[] = []
  const { storage } = db
  try {
    const backup = backUpFirst ? compressToB64Gzip(db.exportZOOD()) : undefined
    if (!db.isActive()) return 'stale'
    for (const [key, raw] of expected)
      if (storage.getString(key) !== raw) return 'stale'
    if (replay && !notify.length) return 'duplicate'
    function remember(key: string, old: string | undefined) {
      undo.push(() =>
        old === undefined ? storage.remove(key) : storage.setString(key, old)
      )
    }
    function write(key: string, value: unknown, old: string | undefined) {
      if (value === undefined) storage.remove(key)
      else storage.set(key, value)
      remember(key, old)
    }
    if (backup !== undefined) {
      const key = backupKey(db.dbIndex)
      write(key, backup, storage.getString(key))
    }
    withSlotAccount(storage, db.dbIndex, link.accountId, () => {
      for (const [key, raw] of records) {
        storage.setString(key, raw)
        remember(key, expected.get(key))
      }
      // Re-inserting deleted records during a quota rollback changes order.
      // Finish the fallible writes before removing any records.
      for (const [key, value] of writes)
        if (value !== undefined) write(key, value, expected.get(key))
      for (const [key, value] of writes)
        if (value === undefined) write(key, value, expected.get(key))
    })
  } catch {
    for (const restore of undo.reverse()) restore()
    return 'failed'
  }
  for (const save of install) save()
  if (append) link.patches.push(incremental)
  publish()
  db.dbMeta.publishSavedEdit(staged.dbMeta.get(), () =>
    notify.forEach((send) => send())
  )
  return 'applied'
}
