import { deepFreeze } from '@genshin-optimizer/common/util'
import type { IDisc, RejectReason } from '@genshin-optimizer/zzz/zood'
import {
  parseStoredDisc,
  parseUploadedDisc,
  validateDisc,
} from '@genshin-optimizer/zzz/zood'
import type {
  ICachedDisc,
  IZenlessObjectDescription,
  IZZZDatabase,
} from '../../Interfaces'
import { zzzSource } from '../../Interfaces'
import type { ZzzDatabase } from '../Database'
import { EquipmentDataManager } from '../DataManager'
import { type ImportResult, namesOwner, type UploadedGear } from '../exim'
import {
  type DiscBucket,
  discGroup,
  indexDiscCandidates,
  matches,
  sameGroup,
  statMask,
} from './discMatching'
import { prioritizeLocation } from './prioritizeLocation'

export { discGroup } from './discMatching'

/** A valid disc from a file. */
type UploadedDisc = UploadedGear & { disc: IDisc }

const flags = (lock: boolean, trash: boolean) => `${lock}:${trash}`

/** Where one import stands in the copies of the index, which imports share. */
class ImportProgress {
  /** The last copy that may still be unmatched. */
  readonly tails = new Map<string[], number>()
  /** Unmatched copies by their flags. Matched ones are dropped from the end. */
  readonly byFlags = new Map<string[], Map<string, string[]>>()
  constructor(private readonly hasEquipment: boolean) {}
  /** A file without owners moves nothing, so there a worn copy is the same. */
  identical(a: ICachedDisc, b: ICachedDisc) {
    return (
      (!this.hasEquipment || !a.location === !b.location) &&
      !discStatsChanged(a, b)
    )
  }
}

export function discStatsChanged(old: IDisc, disc: IDisc) {
  return (
    !sameGroup(old, disc) ||
    old.level !== disc.level ||
    old.substats.length !== disc.substats.length ||
    old.substats.some(
      (stat, i) =>
        stat.key !== disc.substats[i].key ||
        stat.upgrades !== disc.substats[i].upgrades
    )
  )
}

// Each exact signature starts one bucket. A shorter leading copy also
// matches later discs with that prefix, but never the other way round.
function duplicateBuckets(discs: readonly ICachedDisc[]) {
  const buckets = new Map<string, ICachedDisc[]>()
  let shortest = Number.POSITIVE_INFINITY
  for (const disc of discs) {
    let signature = discGroup(disc) + ':' + disc.level
    const stats = disc.substats
    for (let i = 0; i < stats.length; i++) {
      if (i >= shortest) buckets.get(signature)?.push(disc)
      signature += ':' + stats[i].key + '=' + stats[i].upgrades
    }
    shortest = Math.min(shortest, stats.length)
    const copies = buckets.get(signature)
    if (copies) copies.push(disc)
    else buckets.set(signature, [disc])
  }
  return buckets.values()
}

// Linked partial copies can join otherwise separate buckets. The dialog
// needs only the connected IDs, even for thousands of identical copies.
function groupCopies(discs: readonly ICachedDisc[]) {
  const parent = new Map<string, string>()
  function root(id: string): string {
    const next = parent.get(id)
    if (next === undefined || next === id) return id
    const first = root(next)
    parent.set(id, first)
    return first
  }
  for (const row of duplicateBuckets(discs)) {
    if (row.length < 2) continue
    const first = root(row[0].id)
    for (const disc of row) parent.set(root(disc.id), first)
  }
  const groups = new Map<string, string[]>()
  for (const disc of discs) {
    if (!parent.has(disc.id)) continue
    const id = root(disc.id)
    const group = groups.get(id)
    if (group) group.push(disc.id)
    else groups.set(id, [disc.id])
  }
  return [...groups.values()]
}

export class DiscDataManager extends EquipmentDataManager<
  'discs',
  ICachedDisc,
  IDisc
> {
  constructor(database: ZzzDatabase) {
    super(database, 'discs')
  }
  private copyIds: readonly (readonly string[])[] | undefined
  // Previews share the index until an ID or stat changes. Locations and
  // flags are always read from the current manager.
  private candidates: { buckets?: Map<string, DiscBucket> } = {}
  private get buckets() {
    return (this.candidates.buckets ??= indexDiscCandidates(this.values))
  }
  get duplicateCopyIds() {
    return (this.copyIds ??= groupCopies(this.values))
  }
  protected override cache(id: string, disc: ICachedDisc) {
    const old = this.get(id)
    if (!old || discStatsChanged(old, disc)) {
      this.candidates = {}
      this.copyIds = undefined
    }
    super.cache(id, disc)
  }
  override copyFrom(source: this) {
    super.copyFrom(source)
    this.copyIds = undefined
    this.candidates = source.candidates
  }
  override hydrate(keys: readonly string[]) {
    const { storage } = this.database
    for (const key of keys) {
      const raw = storage.getString(key)
      if (raw === undefined) continue
      const parsed = parseStoredDisc(raw)
      if (!parsed) {
        storage.remove(key)
        continue
      }
      const id = this.toCacheKey(key)
      const canonical = parsed.repaired ? JSON.stringify(parsed.disc) : raw
      if (parsed.repaired) storage.setString(key, canonical)
      const cached = Object.assign(parsed.disc, { id })
      if (cached.location) this.attach(cached)
      // The parser owns these rows and substats are the only nested data.
      // Freeze them directly to avoid walking every scalar during startup.
      for (const stat of cached.substats) Object.freeze(stat)
      Object.freeze(cached.substats)
      Object.freeze(cached)
      this.cache(id, cached)
      this.serialized.set(cached, canonical)
    }
  }
  override validate(obj: unknown): IDisc | undefined {
    return validateDisc(obj)
  }
  override toCache(storageObj: IDisc, id: string): ICachedDisc {
    const newDisc = { ...storageObj, id }
    this.attach(newDisc)
    return newDisc
  }
  private attach(newDisc: ICachedDisc) {
    const { id } = newDisc
    const oldDisc = super.get(id)
    if (oldDisc && !sameGroup(oldDisc, newDisc))
      this.database.liveImport.forget(id)
    if (newDisc.location !== oldDisc?.location) {
      const slotKey = newDisc.slotKey
      const prevChar = oldDisc?.location
        ? this.database.chars.getOrCreate(oldDisc.location)
        : undefined
      const newChar = newDisc.location
        ? this.database.chars.getOrCreate(newDisc.location)
        : undefined
      // previously equipped disc at new location
      const prevDisc = super.get(newChar?.equippedDiscs[slotKey])

      //current prevDisc <-> newChar  && newDisc <-> prevChar
      //swap to prevDisc <-> prevChar && newDisc <-> newChar(outside of this if)

      if (prevDisc)
        super.setCached(prevDisc.id, {
          ...prevDisc,
          location: prevChar?.key ?? '',
        })
      if (newChar)
        this.database.chars.setEquippedDisc(newChar.key, slotKey, newDisc.id)
      if (prevChar)
        this.database.chars.setEquippedDisc(
          prevChar.key,
          slotKey,
          prevDisc?.id ?? ''
        )
    } else if (
      oldDisc &&
      newDisc.location &&
      discStatsChanged(oldDisc, newDisc)
    )
      this.database.chars.triggerCharacter(newDisc.location, 'update')
  }
  override deCache(disc: ICachedDisc): IDisc {
    const {
      setKey,
      rarity,
      level,
      slotKey,
      mainStatKey,
      substats,
      location,
      lock,
      trash,
      addedDate,
    } = disc
    return {
      setKey,
      rarity,
      level,
      slotKey,
      mainStatKey,
      substats: substats.map(({ key, upgrades }) => ({
        key,
        upgrades,
      })),
      location,
      lock,
      trash,
      addedDate,
    }
  }

  // Only new discs get a date. Edits can hold the one of another disc, or none.
  protected override setValidated(
    id: string,
    disc: IDisc,
    reason: 'new' | 'update'
  ) {
    const old = this.get(id)
    return super.setValidated(
      id,
      old ? { ...disc, addedDate: old.addedDate } : disc,
      reason
    )
  }
  /** Adds a disc. A copy gets a date of its own. */
  new(value: IDisc): string {
    const id = this.generateKey()
    this.set(id, { ...value, addedDate: Date.now() })
    return id
  }
  // Imports remap original IDs once, after all collisions have been resolved.
  private merging = false
  override remove(key: string, notify = true): ICachedDisc | undefined {
    if (!this.database.canEditInventory()) return
    const old = this.get(key)
    if (!this.merging && old) this.database.generatedBuildList.removeDisc(key)
    const disc = super.remove(key, notify)
    if (disc)
      disc.location &&
        this.database.chars.setEquippedDisc(disc.location, disc.slotKey, '')
    return disc
  }
  protected override uncache(key: string) {
    const old = super.uncache(key)
    if (old) this.candidates = {}
    this.copyIds = undefined
    return old
  }
  importZOOD(
    zood: IZenlessObjectDescription & IZZZDatabase,
    result: ImportResult
  ) {
    this.prepareImport(zood.discs, zood.source === zzzSource)(this, result)
  }
  prepareImport(rows: IDisc[] | undefined, native: boolean) {
    // Only valid rows can signal a full inventory or supply equipment.
    const discs = Array.isArray(rows) ? rows : []
    const valid: UploadedDisc[] = []
    const invalid: IDisc[] = []
    const invalidReasons: RejectReason[][] = []
    const rejectedIds: unknown[] = []
    let hasEquipment = false
    for (const row of discs) {
      // Storage reads replace unknown values. An upload must not turn a disc
      // into a different one.
      const parsed = parseUploadedDisc(row, (row) => this.validate(row))
      // Scanner IDs can conflict with native duplicate resolution.
      if (parsed.disc) {
        // Only this app's own files say when a disc was added.
        if (!native) parsed.disc.addedDate = undefined
        hasEquipment ||= namesOwner(row)
        valid.push({
          disc: deepFreeze(parsed.disc, 3),
          ...this.uploadedIds(row as ICachedDisc, native),
        })
      } else {
        const copy = structuredClone(row)
        if (!native) delete (copy as { id?: string })?.id
        invalid.push(copy)
        rejectedIds.push((row as ICachedDisc | null)?.id)
        invalidReasons.push(parsed.reasons)
      }
    }
    return (target: DiscDataManager, result: ImportResult) => {
      result.discs.import = valid.length + invalid.length
      if (invalid.length) {
        result.discs.invalid = structuredClone(invalid)
        result.discs.invalidReasons = structuredClone(invalidReasons)
        for (const id of rejectedIds) result.rejectedIds.discs.add(id)
      }
      target.merging = true
      try {
        target.mergeDiscs(valid, hasEquipment, native, result)
      } finally {
        target.merging = false
      }
    }
  }
  private mergeDiscs(
    valid: UploadedDisc[],
    hasEquipment: boolean,
    native: boolean,
    result: ImportResult
  ) {
    result.discs.beforeMerge = this.size
    if (!valid.length) {
      result.discs.notInImport = this.size
      return
    }

    const takenIds = new Set(this.keys)
    for (const { id } of valid) if (id) takenIds.add(id)
    const unmatched = new Set(this.keys)
    // A collision can move a copy before or after it is matched. Track
    // saved builds by original ID, independently of remaining candidates.
    const originals = new Map<string, string>()
    if (this.database.generatedBuildList.size)
      for (const id of this.keys) originals.set(id, id)
    const changedIds = new Map<string, string | undefined>()
    function moveReference(from: string, to?: string) {
      const original = originals.get(from)
      if (!original) return
      originals.delete(from)
      if (to) originals.set(to, original)
      changedIds.set(original, to)
    }

    const buckets = result.ignoreDups ? undefined : new Map(this.buckets)
    const progress = new ImportProgress(hasEquipment)
    const importOrder = new Set<string>()
    // The ID in the file of each stored disc that is already imported.
    const fileIds = new Map<string, string>()
    const now = Date.now()
    let reused = false
    for (const { disc, id, fileId } of valid) {
      let importDisc = disc
      let importId = id
      let matchedId: string | undefined
      const bucket = buckets?.get(discGroup(disc))
      if (bucket) {
        const match = this.importMatch(disc, id, bucket, unmatched, progress)
        if (match) {
          const isUpgrade = match.level < disc.level
          isUpgrade
            ? result.discs.upgraded.push(disc)
            : result.discs.unchanged.push(disc)
          matchedId = match.id
          unmatched.delete(match.id)

          if (!importId) importId = match.id // always resolve some id
          importDisc = {
            ...disc,
            location: hasEquipment ? disc.location : match.location,
            addedDate: match.addedDate ?? disc.addedDate,
          }
          // Duplicate matching permits shorter substat lists and ignores flags.
          // Only an exact replacement can keep the frozen object and equipment.
          if (
            !isUpgrade &&
            importId === match.id &&
            importDisc.location === match.location &&
            importDisc.addedDate === match.addedDate &&
            disc.lock === match.lock &&
            disc.trash === match.trash &&
            disc.substats.length === match.substats.length &&
            disc.substats.every(
              (stat, i) => stat.upgrades === match.substats[i].upgrades
            )
          ) {
            reused = true
            importOrder.add(importId)
            fileIds.set(importId, fileId)
            continue
          }
          importOrder.delete(match.id)
          this.remove(match.id, false)
        }
      }
      if (importId) {
        const displaced = this.get(importId)
        if (displaced) {
          // `importid` already in use, get a new id
          const newId = this.generateKey(takenIds)
          takenIds.add(newId)
          if (this.changeId(importId, newId)) {
            importOrder.delete(importId)
            importOrder.add(newId)
            moveReference(importId, newId)
            const movedFileId = fileIds.get(importId)
            if (movedFileId !== undefined) {
              fileIds.delete(importId)
              fileIds.set(newId, movedFileId)
            }
            if (unmatched.delete(importId)) {
              unmatched.add(newId)
              // Moving a copy appends it to this group in the current
              // import only. Other previews retain the original ordering.
              if (buckets) {
                const key = discGroup(displaced)
                const group = buckets.get(key)!
                buckets.set(key, group.withMovedCopy(this.get(newId)!))
              }
            }
          }
        }
      } else {
        importId = this.generateKey(takenIds)
        takenIds.add(importId)
      }
      if (matchedId && matchedId !== importId)
        moveReference(matchedId, importId)
      // This app's own file has the date, unless the disc never had one.
      if (!matchedId && !native) importDisc = { ...disc, addedDate: now }
      this.setValidated(importId, importDisc, matchedId ? 'update' : 'new')
      importOrder.add(importId)
      fileIds.set(importId, fileId)
    }
    for (const [storedId, fileId] of fileIds)
      if (fileId && !result.discIds.has(fileId))
        result.discIds.set(fileId, storedId)
    if (result.keepNotInImport || result.ignoreDups)
      result.discs.notInImport = unmatched.size
    else
      for (const id of unmatched) {
        importOrder.delete(id)
        this.remove(id)
        moveReference(id)
      }
    if (reused) this.restoreImportOrder(importOrder)
    // Incoming build lists are imported later and already use the file's IDs.
    if (changedIds.size)
      this.database.generatedBuildList.remapDiscIds(changedIds)
  }
  // Match the order of the old replacement path, including when a scanner
  // consumes duplicate copies in reverse order. Only rebuild a reordered map.
  private restoreImportOrder(order: Set<string>) {
    let index = this.size - order.size
    for (const id of order) {
      if (this.keys[index++] === id) continue
      const sorted = Object.create(null)
      for (const key of this.keys)
        if (!order.has(key)) sorted[key] = this.data[key]
      for (const key of order) sorted[key] = this.data[key]
      this.data = sorted
      this.copyIds = undefined
      this.candidates = {}
      this.cachedKeys = this.cachedValues = this.cachedEntries = undefined
      this.notifyStore()
      return
    }
  }
  findDuplicateGroups(
    discs: readonly ICachedDisc[] = this.values
  ): ICachedDisc[][] {
    // Only the requested output can be quadratic. A longer copy in a
    // prefix bucket leads its own row in its exact-length bucket.
    const rows = new Map<ICachedDisc, ICachedDisc[]>()
    for (const bucket of duplicateBuckets(discs)) {
      for (let i = 0; i < bucket.length - 1; i++) {
        const disc = bucket[i]
        if (disc.substats.length !== bucket[0].substats.length) continue
        rows.set(disc, [
          disc,
          ...prioritizeLocation(bucket.slice(i + 1), disc.location),
        ])
      }
    }
    const groups: ICachedDisc[][] = []
    for (const disc of discs) {
      const row = rows.get(disc)
      if (row) groups.push(row)
    }
    return groups
  }

  /**
   * Flags are the last tie-breaker, between identical copies. Otherwise those
   * would swap their locks each time the same file is uploaded.
   */
  private preferFlags(
    { lock, trash }: IDisc,
    match: ICachedDisc,
    find: (flags: string) => ICachedDisc | undefined
  ) {
    if (match.lock === lock && match.trash === trash) return match
    const same = find(flags(lock, trash))
    if (same || match.lock === lock) return same ?? match
    return find(flags(lock, !trash)) ?? match
  }
  /** The newest unmatched copy that is identical to `match`, by flags. */
  private findCopy(
    match: ICachedDisc,
    copies: string[],
    unmatched: Set<string>,
    progress: ImportProgress
  ) {
    return (wanted: string) => {
      let lists = progress.byFlags.get(copies)
      if (!lists) {
        lists = new Map()
        for (const id of copies) {
          if (!unmatched.has(id)) continue
          const { lock, trash } = this.get(id)!
          const list = lists.get(flags(lock, trash))
          if (list) list.push(id)
          else lists.set(flags(lock, trash), [id])
        }
        progress.byFlags.set(copies, lists)
      }
      const list = lists.get(wanted)
      if (!list) return undefined
      while (list.length && !unmatched.has(list[list.length - 1])) list.pop()
      for (let i = list.length - 1; i >= 0; i--) {
        const copy = unmatched.has(list[i]) && this.get(list[i])
        if (copy && progress.identical(copy, match)) return copy
      }
      return undefined
    }
  }

  private importMatch(
    disc: IDisc,
    id: string | undefined,
    bucket: DiscBucket,
    unmatched: Set<string>,
    progress: ImportProgress
  ) {
    // Native IDs win, followed by the sole occupant at the requested
    // location (even an upgrade there beats an unrelated duplicate).
    const preferred = (key: string | undefined) => {
      if (!key || !unmatched.has(key)) return
      const mask = bucket.ids.get(key)?.mask
      if (mask === undefined) return
      const candidate = this.get(key)!
      if (matches(disc, candidate, statMask(disc), mask)) return candidate
      return undefined
    }
    const native = id && preferred(id)
    if (native) return native
    if (disc.location) {
      const equipped = preferred(
        this.database.chars.get(disc.location)?.equippedDiscs[disc.slotKey]
      )
      if (equipped) return equipped
    }
    const copies = bucket.copies(disc)
    if (copies) {
      const prefer = (match: ICachedDisc) =>
        this.preferFlags(
          disc,
          match,
          this.findCopy(match, copies, unmatched, progress)
        )
      if (copies.length) {
        // Unassigned copies are consumed newest-first. Skip a consumed
        // suffix just once even for a file with thousands of identical rows.
        if (!disc.location && copies.length > 1) {
          let i = progress.tails.get(copies) ?? copies.length - 1
          while (i >= 0 && !unmatched.has(copies[i])) i--
          progress.tails.set(copies, i)
          for (; i >= 0; i--) {
            if (!unmatched.has(copies[i])) continue
            const candidate = this.get(copies[i])!
            if (!candidate.location) return prefer(candidate)
          }
        }
        for (const key of copies)
          if (unmatched.has(key)) return prefer(this.get(key)!)
      }
      if (bucket.minLevel >= disc.level) return
    }
    const { duplicated, upgraded } = this.groupMatches(
      disc,
      bucket,
      copies,
      unmatched
    )
    const candidates = duplicated.length ? duplicated : upgraded
    const match = candidates[0]
    return (
      match &&
      this.preferFlags(disc, match, (wanted) =>
        candidates.find(
          (copy) =>
            flags(copy.lock, copy.trash) === wanted &&
            progress.identical(copy, match)
        )
      )
    )
  }

  private groupMatches(
    disc: IDisc,
    bucket: DiscBucket,
    copies: string[] | undefined,
    unmatched?: Set<string>
  ) {
    const duplicated: ICachedDisc[] = []
    const upgraded: ICachedDisc[] = []
    const mask = statMask(disc)
    if (copies) {
      for (const id of copies)
        if (!unmatched || unmatched.has(id)) duplicated.push(this.get(id)!)
    }
    if (!copies || bucket.minLevel < disc.level) {
      for (const [id, { mask: other, disc: original }] of bucket.ids) {
        if (copies && original.level >= disc.level) continue
        if (!matches(disc, original, mask, other)) continue
        if (unmatched && !unmatched.has(id)) continue
        const candidate = this.get(id)!
        if (candidate.level === disc.level) duplicated.push(candidate)
        else upgraded.push(candidate)
      }
    }
    return {
      duplicated: prioritizeLocation(duplicated, disc.location),
      upgraded: prioritizeLocation(upgraded, disc.location),
    }
  }

  findDups(
    editorDisc: IDisc,
    idList?: Iterable<string>
  ): { duplicated: ICachedDisc[]; upgraded: ICachedDisc[] } {
    // The editor can start matching before a level or substats are entered.
    if (editorDisc.level === undefined || editorDisc.substats === undefined)
      editorDisc = {
        ...editorDisc,
        level: editorDisc.level ?? 0,
        substats: editorDisc.substats ?? [],
      }
    if (!idList) {
      const bucket = this.buckets.get(discGroup(editorDisc))
      return bucket
        ? this.groupMatches(editorDisc, bucket, bucket.copies(editorDisc))
        : { duplicated: [], upgraded: [] }
    }
    const duplicated: ICachedDisc[] = []
    const upgraded: ICachedDisc[] = []
    const mask = statMask(editorDisc)
    for (const id of idList) {
      const candidate = this.get(id)
      if (
        !candidate ||
        !sameGroup(editorDisc, candidate) ||
        !matches(editorDisc, candidate, mask, statMask(candidate))
      )
        continue
      if (candidate.level === editorDisc.level) duplicated.push(candidate)
      else upgraded.push(candidate)
    }
    return {
      duplicated: prioritizeLocation(duplicated, editorDisc.location),
      upgraded: prioritizeLocation(upgraded, editorDisc.location),
    }
  }
}

// Re-export validation functions for backward compatibility
// The schemas are now the single source of truth in zood
export {
  validateDisc,
  validateDiscWithErrors as validateDiscBasedOnRarity,
} from '@genshin-optimizer/zzz/zood'
