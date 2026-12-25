import type {
  DBStorage,
  TriggerString,
} from '@genshin-optimizer/common/database'
import {
  Database,
  DBLocalStorage,
  loadJsonOrB64GzipFromStorage,
  SandboxStorage,
  serializeSnapshot,
} from '@genshin-optimizer/common/database'
import {
  encodeBackupSync,
  gzipTextAsync,
  loadBackupCodec,
} from '@genshin-optimizer/common/util'
import { parseFormulaRef } from '@genshin-optimizer/zzz/formula/persistence'
import type { IZenlessObjectDescription, IZZZDatabase } from '../Interfaces'
import { zzzSource } from '../Interfaces'
import { DBMetaEntry, DisplayDiscEntry, type IDBMeta } from './DataEntries/'
import { DisplayCharacterEntry } from './DataEntries/DisplayCharacterEntry'
import { DisplayWengineEntry } from './DataEntries/DisplayWengineEntry'
import { CharacterDataManager } from './DataManagers/CharacterDataManager'
import { CharMetaDataManager } from './DataManagers/CharMetaDataManager'
import { DiscDataManager } from './DataManagers/DiscDataManager'
import { GeneratedBuildListDataManager } from './DataManagers/GeneratedBuildListDataManager'
import { OptConfigDataManager } from './DataManagers/OptConfigDataManager'
import { type Team, TeamDataManager } from './DataManagers/TeamDataManager'
import { WengineDataManager } from './DataManagers/WengineDataManager'
import type { ImportResult } from './exim'
import { newImportResult } from './exim'
import {
  idsKey,
  linkKey,
  backupKey as preSyncKey,
  withSlotAccount,
} from './liveImport/link'
import { LiveImport } from './liveImport/storage'
import { currentDBVersion, migrateStorage, migrateZOOD } from './migrate'
import { isOutdated } from './outdated'
import {
  CopyNotSavedError,
  CopyUnreadableError,
  encodeSlotCopy,
  readSlotCopy,
  slotCopyKey,
  writeEntry,
} from './slotCopy'
import { saveSlotSummary } from './slotSummary'
import { importSquads } from './squadImport'
import { isUntouched } from './untouched'

// Storage keeps insertion order when an existing key is updated. Remember
// reordered inventories separately so unchanged rows need no remove/reinsert.
const orderKey = 'zzz_recordOrder'
// Keep JSON tokens in insertion order so deletions only encode the removed ID.
function encodeOrder(keys: Set<string>) {
  return keys.size ? `[${Array.from(keys).join(',')}]` : undefined
}
const backupKey = (slot: number) => `zzz_extraDatabase_${slot}`
const displayKey = (slot: number) => `zzz_slotDisplay_${slot}`
const displayEntries = [
  'zzz_display_character',
  'zzz_display_disc',
  'zzz_display_wengine',
]

/** Whether a squad has rows that only the formula catalog can check. */
const namesFormulas = ({ frames, bangboo }: Team) =>
  !!bangboo?.conditionals.length ||
  frames.some(({ ref, conditionals }) => ref || conditionals.length)

// A failed restore must not prevent unrelated records from being restored.
function rollback(undo: (() => void)[]) {
  const errors: unknown[] = []
  while (undo.length) {
    try {
      undo.pop()!()
    } catch (error) {
      errors.push(error)
    }
  }
  if (errors.length)
    throw new AggregateError(errors, 'Database rollback failed')
}

function prepareUpload({ discs, ...metadata }: IZZZDatabase) {
  // Disc validation already creates owned records, including their substats.
  const upload: IZZZDatabase = structuredClone(metadata)
  if (discs !== undefined) upload.discs = discs
  return migrateZOOD(upload)
}

type FormulaValidation = Pick<
  typeof import('@genshin-optimizer/zzz/formula/validation'),
  'getConditional' | 'validateFormulaRef'
>

// Preview and transaction rows live in their managers until commit. Keep
// version/index strings, but don't serialize transient edits or metadata.
class StagingStorage extends SandboxStorage {
  override set() {}
}

export class ZzzDatabase extends Database {
  readonly liveImport: LiveImport
  discs: DiscDataManager
  chars: CharacterDataManager
  teams: TeamDataManager
  wengines: WengineDataManager
  optConfigs: OptConfigDataManager
  charMeta: CharMetaDataManager
  dbMeta: DBMetaEntry
  displayDisc: DisplayDiscEntry
  displayCharacter: DisplayCharacterEntry
  displayWengine: DisplayWengineEntry
  generatedBuildList: GeneratedBuildListDataManager
  dbIndex: 1 | 2 | 3 | 4
  dbVer: number

  keyPrefix = 'zzz'
  private orderedKeys = new Set<string>()

  constructor(
    dbIndex: 1 | 2 | 3 | 4,
    storage: DBStorage,
    private validation?: FormulaValidation,
    seed?: ZzzDatabase
  ) {
    super(storage)
    const empty =
      storage instanceof SandboxStorage &&
      !storage.getDBVersion() &&
      !storage.keys.length
    if (empty) storage.setDBVersion(currentDBVersion)
    else migrateStorage(storage)
    // Transfer non DataManager/DataEntry data from storage
    this.dbIndex = dbIndex
    this.dbVer = storage.getDBVersion()
    if (storage.getString(storage.dbIndexKey) !== String(dbIndex))
      storage.setDBIndex(dbIndex)

    // Handle Datamanagers
    this.chars = new CharacterDataManager(this)

    // discs needs to be instantiated after character to check for relations
    this.discs = new DiscDataManager(this)

    // Wengines needs to be instantiated after character to check for relations
    this.wengines = new WengineDataManager(this)

    // Depends on wengines and discs
    this.generatedBuildList = new GeneratedBuildListDataManager(this)

    // Depends on discs and characters
    this.optConfigs = new OptConfigDataManager(this)

    // Depends on optConfigs
    this.teams = new TeamDataManager(this)
    this.charMeta = new CharMetaDataManager(this)

    // Bucket once, then hydrate in dependency order, regardless of storage order.
    if (!empty) {
      const buckets = new Map<string, string[]>()
      for (const manager of this.dataManagers)
        buckets.set(manager.goKeySingle, [])
      const order = storage.get(orderKey)
      let keys = storage.keys
      if (Array.isArray(order)) {
        const remaining = new Set(keys)
        const ordered = order.filter((key) => remaining.delete(key))
        for (const key of ordered) this.orderedKeys.add(JSON.stringify(key))
        keys = [...ordered, ...remaining]
      }
      for (const key of keys) {
        const end = key.indexOf('_', this.keyPrefix.length + 1)
        if (end !== -1) buckets.get(key.slice(0, end))?.push(key)
      }
      this.chars.attachEquipment(() => {
        for (const manager of this.dataManagers)
          manager.hydrate(buckets.get(manager.goKeySingle)!)
      })
    }

    // Handle DataEntries
    this.dbMeta = new DBMetaEntry(this, seed?.dbMeta.get())
    this.displayDisc = new DisplayDiscEntry(this, seed?.displayDisc.get())
    this.displayCharacter = new DisplayCharacterEntry(
      this,
      seed?.displayCharacter.get()
    )
    this.displayWengine = new DisplayWengineEntry(
      this,
      seed?.displayWengine.get()
    )
    this.liveImport = new LiveImport(this, (incremental) => {
      if (!incremental) return this.cloneForPreview()
      const staged = new ZzzDatabase(
        this.dbIndex,
        new StagingStorage(),
        this.validation,
        this
      )
      staged.chars.stageFrom(this.chars)
      staged.discs.stageFrom(this.discs)
      staged.wengines.stageFrom(this.wengines)
      return staged
    })

    const markEdited = (_key: string, reason: TriggerString) => {
      if (reason !== 'invalid') this.dbMeta.markEdited()
    }
    this.discs.followAny(markEdited)
    this.wengines.followAny(markEdited)
    this.charMeta.followAny(markEdited)
    // An ID removed from an ordered import can be reused by an unrelated row.
    const pruneOrder = () => {
      if (!this.isCurrent()) return
      const order = encodeOrder(this.orderedKeys)
      if (order === undefined) this.storage.remove(orderKey)
      else this.storage.setString(orderKey, order)
    }
    for (const manager of this.dataManagers)
      manager.followAny((id, reason) => {
        if (
          reason === 'remove' &&
          this.orderedKeys.size &&
          this.orderedKeys.delete(JSON.stringify(manager.toStorageKey(id)))
        )
          this.notifyStore(pruneOrder)
      })
  }
  validateFormulaRef(raw: unknown) {
    return this.validation
      ? this.validation.validateFormulaRef(raw)
      : parseFormulaRef(raw)
  }
  get conditionalLookup() {
    return this.validation?.getConditional
  }
  get needsFormulaValidation() {
    return (
      !this.validation &&
      (this.teams.values.some(namesFormulas) ||
        this.generatedBuildList.values.some((list) => list.target || list.hits))
    )
  }
  /**
   * Recheck this slot once, before a calculator can consume any saved rows.
   * False in a tab that is about to reload the slot instead.
   */
  enableFormulaValidation(validation: FormulaValidation) {
    if (this.validation) return true
    const canSave = this.isCurrent()
    // An outdated tab never reloads. It keeps the checked rows in memory.
    if (!canSave && !isOutdated()) return false
    this.validation = validation
    const publish = canSave ? 'setCached' : 'publishSaved'
    for (const [key, team] of this.teams.entries) {
      if (!namesFormulas(team)) continue
      const valid = this.teams.validate(team, key)
      if (!valid) continue
      const { frames, bangboo } = valid
      if (
        JSON.stringify([team.frames, team.bangboo]) !==
        JSON.stringify([frames, bangboo])
      )
        this.teams[publish](key, {
          ...team,
          frames,
          ...(bangboo && { bangboo }),
        })
    }
    for (const [id, list] of this.generatedBuildList.entries) {
      const { target, targetLabel, hits } = list
      if (!target && !hits) continue
      const valid = this.generatedBuildList.checkTarget(list)
      if (
        JSON.stringify([target, targetLabel, hits]) !==
        JSON.stringify([valid.target, valid.targetLabel, valid.hits])
      )
        this.generatedBuildList[publish](id, { ...list, ...valid })
    }
    return true
  }
  get dataManagers() {
    // Characters precede gear, gear precedes builds, and configs precede teams.
    return [
      this.chars,
      this.discs,
      this.wengines,
      this.charMeta,
      this.generatedBuildList,
      this.optConfigs,
      this.teams,
    ] as const
  }
  get dataEntries() {
    return [
      this.dbMeta,
      this.displayDisc,
      this.displayCharacter,
      this.displayWengine,
    ] as const
  }

  /**
   * Without anything that the player could miss. Agents, squads and search
   * settings that the app created by itself don't count until they are changed.
   */
  get isEmpty() {
    return isUntouched(this)
  }

  exportZOOD() {
    const zood: Partial<IZZZDatabase & IZenlessObjectDescription> = {
      format: 'ZOD',
      dbVersion: currentDBVersion,
      source: zzzSource,
      version: 1,
    }
    this.dataManagers.map((dm) => dm.exportZOOD(zood))
    this.dataEntries.map((de) => de.exportZOOD(zood))
    return zood as IZZZDatabase & IZenlessObjectDescription
  }
  previewZOOD(
    parsed: IZZZDatabase,
    keepNotInImport: boolean,
    ignoreDups: boolean
  ) {
    return this.prepareZOODPreview(parsed)(keepNotInImport, ignoreDups)
  }
  /** One snapshot per upload. Option changes still match against the live inventory. */
  prepareZOODPreview(parsed: IZZZDatabase) {
    const { discs, ...rest } = prepareUpload(parsed)
    const merge = this.discs.prepareImport(discs, rest.source === zzzSource)
    return (keepNotInImport: boolean, ignoreDups: boolean) => {
      const importedDatabase = this.cloneForPreview()
      importedDatabase.liveImport.copyFrom(this.liveImport)
      const importResult = importedDatabase.applyImport(
        structuredClone(rest),
        keepNotInImport,
        ignoreDups,
        merge
      )
      return { importedDatabase, importResult }
    }
  }
  cloneForEquipment() {
    const importedDatabase = new ZzzDatabase(
      this.dbIndex,
      new StagingStorage(),
      this.validation,
      this
    )
    importedDatabase.chars.copyFrom(this.chars)
    importedDatabase.discs.copyFrom(this.discs)
    importedDatabase.wengines.copyFrom(this.wengines)
    return importedDatabase
  }
  get isStaging() {
    return this.storage instanceof StagingStorage
  }
  private cloneForPreview() {
    const importedDatabase = this.cloneForEquipment()
    importedDatabase.charMeta.copyFrom(this.charMeta)
    importedDatabase.generatedBuildList.copyFrom(this.generatedBuildList)
    importedDatabase.optConfigs.copyFrom(this.optConfigs)
    importedDatabase.teams.copyFrom(this.teams)
    return importedDatabase
  }
  importZOOD(
    zood: IZenlessObjectDescription & IZZZDatabase,
    keepNotInImport: boolean,
    ignoreDups: boolean
  ): ImportResult {
    return this.applyImport(prepareUpload(zood), keepNotInImport, ignoreDups)
  }
  private applyImport(
    zood: IZZZDatabase,
    keepNotInImport: boolean,
    ignoreDups: boolean,
    merge?: ReturnType<DiscDataManager['prepareImport']>
  ): ImportResult {
    const source = zood.source ?? 'Unknown'
    const result: ImportResult = newImportResult(
      source,
      keepNotInImport,
      ignoreDups
    )

    const countCharacters = this.chars.trackImport(zood['characters'])
    // Follow updates from disc/wengine to gather import results
    const unfollows = [
      this.discs.followAny((_key, reason, value) =>
        result.discs[reason].push(value)
      ),
      this.wengines.followAny((_key, reason, value) =>
        result.wengines[reason].push(value)
      ),
    ]

    try {
      this.dbMeta.batchEdits(() => {
        // Each manager needs its place in this sequence, also a new one:
        // Agents, then gear, then the squads that refer to both.
        this.chars.importZOOD(zood, result)
        if (merge) merge(this.discs, result)
        else this.discs.importZOOD(zood, result)
        this.wengines.importZOOD(zood, result)
        importSquads(this, zood, result)
        this.dataEntries.forEach((de) => de.importZOOD(zood, result))
      })
    } finally {
      unfollows.forEach((f) => f())
    }
    countCharacters(result.characters)

    return result
  }
  saveStorage() {
    this.liveImport.saveStorage()
    this.dataManagers.map((dm) => dm.saveStorage())
    this.dataEntries.map((de) => de.saveStorage())
    this.storage.setDBVersion(this.dbVer)
    this.storage.setDBIndex(this.dbIndex)
  }
  private snapshot() {
    const snapshot: Record<string, string> = Object.create(null)
    const liveStorage = this.storage
    try {
      this.storage = new SandboxStorage(snapshot, 'zzz')
      this.saveStorage()
    } finally {
      this.storage = liveStorage
    }
    return snapshot
  }

  private writeDiff(
    next: ZzzDatabase,
    snapshot: Record<string, string>,
    undo: (() => void)[]
  ) {
    const { storage } = this
    let removed = false
    // Reinserted keys can move to the end even when every value rolls back.
    // Undone last, since saving their order must not take the room that other
    // entries need. If it doesn't fit, only the order is lost.
    undo.unshift(() => {
      if (!removed) return
      const order = this.recordOrder(storage)
      const encoded = encodeOrder(order)
      try {
        if (encoded) storage.setString(orderKey, encoded)
        else storage.remove(orderKey)
        this.orderedKeys = order
      } catch {
        // A reload lists these records last.
      }
    })
    function write(key: string, value?: string) {
      const old = storage.getString(key)
      if (old === value) return
      if (value === undefined) {
        removed = true
        storage.remove(key)
      } else storage.setString(key, value)
      undo.push(() => {
        if (storage.getString(key) !== value) return
        if (old === undefined) storage.remove(key)
        else storage.setString(key, old)
      })
    }
    for (const manager of this.dataManagers)
      for (const key of manager.storageKeys) if (!(key in snapshot)) write(key)
    if (!(linkKey in snapshot)) write(linkKey)
    if (!(idsKey in snapshot)) write(idsKey)
    for (const key of this.liveImport.removalKeys)
      if (!(key in snapshot)) write(key)
    for (const key in snapshot) write(key, snapshot[key])

    const order = next.recordOrder(storage)
    write(orderKey, encodeOrder(order))
    const previous = next.orderedKeys
    undo.push(() => {
      next.orderedKeys = previous
    })
    next.orderedKeys = order
  }
  private recordOrder(storage: DBStorage) {
    const positions = new Map(storage.keys.map((key, index) => [key, index]))
    const reordered = new Set<string>()
    for (const manager of this.dataManagers) {
      const keys = manager.storageKeys
      if (
        keys.some(
          (key, i) => i > 0 && positions.get(key)! < positions.get(keys[i - 1])!
        )
      )
        for (const key of keys) reordered.add(JSON.stringify(key))
    }
    return reordered
  }

  /**
   * This slot's saved copy as a database for `replaceWith`, or undefined if
   * another copy than the one with this header is stored now.
   */
  async openCopy(header: string) {
    const copy = await readSlotCopy(this.dbIndex, header)
    if (!copy) return undefined
    // Unlike a preview, it takes nothing from this slot, which a restore
    // replaces as a whole.
    const db = new ZzzDatabase(
      this.dbIndex,
      new StagingStorage(),
      this.validation
    )
    try {
      const { discs, wengines, characters } = db.importZOOD(copy, false, false)
      // An upload leaves these out, but a restore must bring back everything.
      if ([discs, wengines, characters].some(({ invalid }) => invalid.length))
        throw new Error('The copy has gear or Agents that are unknown')
      // Uploads count as an edit, but this only brings back the last one.
      const meta = copy[db.dbMeta.dataKey] as Partial<IDBMeta> | undefined
      if (meta?.lastEdit) db.dbMeta.set({ lastEdit: meta.lastEdit })
    } catch (cause) {
      throw new CopyUnreadableError(undefined, { cause })
    }
    return db
  }

  /**
   * Transfer this slot to an upload preview or an opened copy, without saving
   * the discarded DB. What it held becomes its copy in the same transaction,
   * unless it was empty. Throws a `CopyNotSavedError` if only the copy can't be
   * saved. `withoutCopy` then also removes an older copy, which would no longer
   * be from before the last change.
   */
  async replaceWith(
    next: ZzzDatabase,
    active: ZzzDatabase = this,
    options: { signal?: AbortSignal; withoutCopy?: boolean } = {}
  ) {
    if (next === this || next.dbIndex !== this.dbIndex) return false
    return this.replace(next, active, options)
  }

  /**
   * Empty this slot in the same way as `replaceWith`, also while Live Import
   * manages it. The account link goes too. Returns the empty database, or
   * false if another change came first.
   */
  async deleteData(
    active: ZzzDatabase = this,
    options: { withoutCopy?: boolean } = {}
  ) {
    const next = new ZzzDatabase(
      this.dbIndex,
      new StagingStorage(),
      this.validation
    )
    next.dbMeta.set({ lastEdit: Date.now() })
    const saved = await this.replace(next, active, {
      ...options,
      deletes: true,
    })
    return saved && next
  }

  private async replace(
    next: ZzzDatabase,
    active: ZzzDatabase,
    {
      signal,
      withoutCopy = false,
      deletes = false,
    }: { signal?: AbortSignal; withoutCopy?: boolean; deletes?: boolean }
  ) {
    const canReplace = () =>
      deletes ? active.isCurrent() : active.canEditInventory(this)
    if (!canReplace()) return false
    const revision = localStorage.getItem('zzz_databaseRevision')
    const storage = this.storage
    const snapshot = next.snapshot()
    const keepsOldCopy = this.isEmpty
    const [compressed, copy] = await Promise.all([
      gzipTextAsync(serializeSnapshot(snapshot)),
      keepsOldCopy || withoutCopy ? undefined : encodeSlotCopy(this),
    ])
    if (
      signal?.aborted ||
      storage !== this.storage ||
      !canReplace() ||
      !this.isCurrent() ||
      revision !== localStorage.getItem('zzz_databaseRevision')
    )
      return false
    const undo: (() => void)[] = []
    try {
      if (withoutCopy && !keepsOldCopy)
        writeEntry(slotCopyKey(this.dbIndex), undefined, undo)
      if (deletes) writeEntry(preSyncKey(this.dbIndex), undefined, undo)
      // The records of the active slot take much more room than its backup, so
      // there `saveBackup` can write it last, unless the slot is emptied.
      const backup =
        deletes || storage instanceof SandboxStorage ? compressed : undefined
      this.writeSlot(next, snapshot, { backup, copy }, undo)
      if (!active.isCurrent() || !this.isCurrent()) {
        rollback(undo)
        return false
      }
      next.saveBackup(compressed)
    } catch (cause) {
      rollback(undo)
      if (copy && this.fitsWithoutCopy(next, snapshot, compressed))
        throw new CopyNotSavedError(undefined, { cause })
      throw cause
    }
    this.liveImport.cancel()
    this.active = false
    next.storage = this.storage
    this.orderedKeys.clear()
    this.storage = new SandboxStorage()
    return true
  }

  /** A `backup` or `copy` that is left out stays as it is. */
  private writeSlot(
    next: ZzzDatabase,
    snapshot: Record<string, string>,
    {
      backup,
      copy,
    }: { backup?: string | undefined; copy?: string | undefined },
    undo: (() => void)[]
  ) {
    const entries: [key: string, value: string][] = []
    if (backup) entries.push([backupKey(this.dbIndex), backup])
    if (copy) entries.push([slotCopyKey(this.dbIndex), copy])
    // If the storage is nearly full, the larger entries only fit in the room of
    // those that get smaller.
    for (const [key, value] of entries)
      if (value.length < (localStorage.getItem(key)?.length ?? 0))
        writeEntry(key, value, undo)
    this.writeDiff(next, snapshot, undo)
    for (const [key, value] of entries) writeEntry(key, value, undo)
  }

  /** Whether `replaceWith` failed only because of the copy. Changes nothing. */
  private fitsWithoutCopy(
    next: ZzzDatabase,
    snapshot: Record<string, string>,
    backup: string
  ) {
    if (!this.isCurrent()) return false
    // Only take the old copy away if its room makes the difference.
    return [false, true].some((removesOldCopy) => {
      const undo: (() => void)[] = []
      try {
        if (removesOldCopy)
          writeEntry(slotCopyKey(this.dbIndex), undefined, undo)
        this.writeSlot(next, snapshot, { backup }, undo)
        return true
      } catch {
        return false
      } finally {
        rollback(undo)
      }
    })
  }

  swapStorage(other: ZzzDatabase) {
    if (!this.isCurrent() || !other.isCurrent()) return false
    const mine = this.snapshot()
    const theirs = other.snapshot()
    if (this.dbIndex !== other.dbIndex) {
      for (const [db, snapshot] of [
        [this, mine],
        [other, theirs],
      ] as const) {
        db.flushBeforeRelease(snapshot)
        // Display edits and the last-used Agent live in the active store and
        // don't dirty backups. Keep them separately when handing the live store
        // to another slot.
        if (db.storage instanceof DBLocalStorage && db.isActive()) {
          const key = displayKey(db.dbIndex)
          const display = JSON.stringify({
            ...Object.fromEntries(
              displayEntries.map((key) => [key, db.storage.getString(key)])
            ),
            optCharKey: db.dbMeta.get().optCharKey ?? null,
          })
          if (db.storage.getString(key) !== display)
            db.storage.setString(key, display)
        }
      }
    }
    if (!this.isCurrent() || !other.isCurrent()) return false
    const undo: (() => void)[] = []
    try {
      const live =
        this.storage instanceof DBLocalStorage ? this.storage : other.storage
      withSlotAccount(live, this.dbIndex, this.liveImport.accountId, () =>
        withSlotAccount(live, other.dbIndex, other.liveImport.accountId, () => {
          this.writeDiff(other, theirs, undo)
          other.writeDiff(this, mine, undo)
        })
      )
    } catch (error) {
      rollback(undo)
      throw error
    }
    this.liveImport.cancel()
    other.liveImport.cancel()
    const thisStorage = this.storage
    this.storage = other.storage
    other.storage = thisStorage
    return true
  }
  private backupState:
    | 'unwatched'
    | 'unchecked'
    | 'dirty'
    | 'clean'
    | { current: () => boolean; committed: () => void } = 'unwatched'
  static loadBackup(slot: number): Record<string, string> {
    const snapshot = loadJsonOrB64GzipFromStorage(backupKey(slot))
    // Even reading a value that this version can't parse would remove it.
    const display = isOutdated()
      ? undefined
      : new DBLocalStorage(localStorage).get(displayKey(slot))
    for (const key of displayEntries)
      if (typeof display?.[key] === 'string') snapshot[key] = display[key]
    if (display && 'optCharKey' in display) {
      const raw = snapshot['zzz_dbMeta']
      try {
        const meta = typeof raw === 'string' ? JSON.parse(raw) : {}
        if (meta && typeof meta === 'object' && !Array.isArray(meta)) {
          if (typeof display.optCharKey === 'string')
            meta.optCharKey = display.optCharKey
          else delete meta.optCharKey
          snapshot['zzz_dbMeta'] = JSON.stringify(meta)
        }
      } catch {
        // Leave a damaged metadata entry for validation to handle.
      }
    }
    return snapshot
  }
  private get pendingKey() {
    return `zzz_backupPending_${this.dbIndex}`
  }
  // Storage events can arrive after a click, a socket frame or pagehide.
  private isLatestRevision = () => true
  /**
   * Which guard a write needs:
   * - Anything saved through a database checks its `isCurrent()`. That is false
   *   in an outdated tab, and also in one that has yet to load what another tab
   *   of the same version saved.
   * - Entries read or written without a database, such as slot summaries and
   *   accounts, check `isOutdated()`. So does reading an entry with
   *   `DBLocalStorage.get`, which removes one that it can't parse.
   *
   * The tab that opened the active slot vouches for it through `watchBackup`.
   * An inactive slot has no such watcher. Previews are never saved, so they
   * always stay usable.
   */
  isCurrent = () =>
    this.isLatestRevision() &&
    (this.isStaging ||
      !(this.storage instanceof SandboxStorage) ||
      !isOutdated())
  // A swapped-out instance can still be edited as an inactive slot, but
  // late solver callbacks must never save through it.
  private active = true
  isActive() {
    return (
      this.active &&
      this.isCurrent() &&
      this.storage.getString(this.storage.dbIndexKey) === String(this.dbIndex)
    )
  }
  liveImportEnabled = () => false
  canEditInventory(slot: ZzzDatabase = this) {
    return (
      this.isCurrent() &&
      !(slot.liveImport.accountId && this.liveImportEnabled())
    )
  }
  flushBackup = () => this.flushBeforeRelease()
  private flushBeforeRelease(snapshot?: Record<string, string>) {
    const current =
      typeof this.backupState === 'object'
        ? this.backupState.current
        : () => this.isActive()
    if (
      this.backupState === 'unwatched' ||
      this.backupState === 'clean' ||
      !current()
    )
      return
    // Defer even reading the backup until a forced flush. Recognize gzip
    // and legacy JSON without inflating a clean inventory.
    if (this.backupState === 'unchecked') {
      const raw = localStorage.getItem(backupKey(this.dbIndex))
      if (
        raw &&
        (raw.startsWith('H4sI') || raw.startsWith('[') || /^\s*\{/.test(raw))
      ) {
        this.backupState = 'clean'
        return
      }
      this.backupState = 'dirty'
    }
    const encoded = encodeBackupSync(
      serializeSnapshot(snapshot ?? this.snapshot())
    )
    if (current()) this.saveBackup(encoded)
  }
  watchBackup(cache?: { current: () => boolean; publish: () => void }) {
    this.active = true
    const liveStorage = this.storage
    if (cache)
      this.isLatestRevision = () =>
        this.storage === liveStorage && cache.current()
    let firstEdit = true
    const edited = (reason: TriggerString) => {
      if (reason === 'invalid') return
      cache?.publish()
      // Another tab can load the live records and swap out this slot
      // before we leave the page. Mark the first edit of a burst.
      if (this.backupState !== 'dirty' && this.isCurrent())
        localStorage.setItem(this.pendingKey, '1')
      if (firstEdit) {
        firstEdit = false
        // Warm the synchronous flush path, even on a new, already dirty slot.
        // A failed or unfinished request can still save the compact snapshot.
        void loadBackupCodec().catch(() => {})
      }
      this.backupState = 'dirty'
    }
    let { name: lastName, lastEdit: lastEditTime } = this.dbMeta.get()
    const metaEdited = (reason: TriggerString, meta: IDBMeta) => {
      if (reason === 'invalid') return
      // Remembered navigation (optCharKey) stays out of the shared revision so
      // opening another Agent in a second tab doesn't reload other tabs.
      if (meta.name === lastName && meta.lastEdit === lastEditTime) return
      lastName = meta.name
      lastEditTime = meta.lastEdit
      edited(reason)
    }
    const unfollow = [
      ...this.dataManagers.map((manager) =>
        manager.followStore(() => edited('update'))
      ),
      this.dbMeta.follow(metaEdited),
    ]
    const onVisibilityChange = async () => {
      if (
        document.visibilityState !== 'hidden' ||
        this.backupState !== 'dirty' ||
        !this.isActive()
      )
        return
      try {
        await this.toExtraLocalDB({ current: () => this.isActive() })
      } catch {
        // Live records remain durable. Retry on pagehide or a slot switch.
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', this.flushBackup)
    if (
      !(backupKey(this.dbIndex) in localStorage) ||
      this.pendingKey in localStorage
    )
      this.backupState = 'dirty'
    else if (this.backupState !== 'clean') this.backupState = 'unchecked'
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', this.flushBackup)
      unfollow.forEach((stop) => stop())
      // Other inactive slots may still be saving through this generation.
      // They survive local swaps but must still reject edits from stale tabs.
      if (this.storage !== liveStorage)
        this.isLatestRevision = cache?.current ?? (() => true)
      this.active = false
      this.backupState = 'unwatched'
    }
  }
  override async toExtraLocalDB({
    current,
    onSaved,
  }: {
    current?: () => boolean
    onSaved?: () => void
  } = {}) {
    if (!this.isCurrent()) return false
    const storage = this.storage
    const revision = localStorage.getItem('zzz_databaseRevision')
    // An inactive edit owns only this slot. A live revision in another
    // inventory may replace the provider while compression is in flight.
    const inactive = storage instanceof SandboxStorage
    const original = inactive && localStorage.getItem(backupKey(this.dbIndex))
    const display = inactive && localStorage.getItem(displayKey(this.dbIndex))
    let saved = false
    const pending = {
      committed: () => {
        saved = true
        onSaved?.()
      },
      current: () =>
        !isOutdated() &&
        this.storage === storage &&
        (inactive
          ? localStorage.getItem('zzz_dbIndex') !== String(this.dbIndex) &&
            original === localStorage.getItem(backupKey(this.dbIndex)) &&
            display === localStorage.getItem(displayKey(this.dbIndex))
          : this.isCurrent() &&
            (current
              ? current()
              : revision === localStorage.getItem('zzz_databaseRevision'))),
    }
    this.backupState = pending
    // Inactive slots have no live records and no provider pagehide listener.
    const release = () => this.flushBackup()
    if (storage instanceof SandboxStorage)
      window.addEventListener('pagehide', release)
    try {
      const compressed = await gzipTextAsync(serializeSnapshot(this.snapshot()))
      // pagehide or a slot swap may already have flushed this same edit.
      if (this.backupState !== pending || !pending.current()) return saved
      this.saveBackup(compressed)
      return true
    } finally {
      if (storage instanceof SandboxStorage)
        window.removeEventListener('pagehide', release)
      if (this.backupState === pending) this.backupState = 'dirty'
    }
  }
  private saveBackup(encoded: string) {
    withSlotAccount(
      new DBLocalStorage(localStorage),
      this.dbIndex,
      this.liveImport.accountId,
      () => localStorage.setItem(backupKey(this.dbIndex), encoded)
    )
    if (displayKey(this.dbIndex) in localStorage)
      localStorage.removeItem(displayKey(this.dbIndex))
    if (this.pendingKey in localStorage)
      localStorage.removeItem(this.pendingKey)
    const pending = this.backupState
    // Keep a failed write pending so another swap cannot discard live edits.
    this.backupState = 'clean'
    saveSlotSummary(this)
    if (typeof pending === 'object') pending.committed()
  }
}
