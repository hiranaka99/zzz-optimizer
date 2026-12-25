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
  discKey,
  indexDiscCandidates,
  matches,
  sameGroup,
  statMask,
} from './discMatching'
import {
  copyRanks,
  matchIdentical,
  preferredCopy,
  resolveOwners,
} from './matchCopies'
import { prioritizeLocation } from './prioritizeLocation'

export { discGroup } from './discMatching'

/** A valid disc from a file. */
type UploadedDisc = UploadedGear<IDisc>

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

/** Keeps stored substats that a shorter file row left out. */
function mergedSubstats(disc: IDisc, match: IDisc) {
  if (disc.substats.length >= match.substats.length) return disc.substats
  return match.level < disc.level
    ? [...disc.substats, ...match.substats.slice(disc.substats.length)]
    : match.substats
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
        valid.push(this.uploadedGear(row as ICachedDisc, parsed.disc, native))
      } else {
        const copy = structuredClone(row)
        if (!native) delete (copy as { id?: string })?.id
        invalid.push(copy)
        rejectedIds.push((row as ICachedDisc | null)?.id)
        invalidReasons.push(parsed.reasons)
      }
    }
    resolveOwners(valid, ({ slotKey }) => slotKey)
    for (const { gear } of valid) deepFreeze(gear, 3)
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
    const matchedIds = result.ignoreDups
      ? new Map<UploadedDisc, string>()
      : this.matchUpload(valid, hasEquipment, result.keepNotInImport)
    // The rows by the stored disc that they still have to update.
    const waiting = new Map([...matchedIds].map(([row, id]) => [id, row]))
    const unmatched = new Set(this.keys.filter((id) => !waiting.has(id)))
    // A collision can move a copy before or after its row is imported. Track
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

    const importOrder = new Set<string>()
    // The ID in the file of each stored disc that is already imported.
    const fileIds = new Map<string, string>()
    const now = Date.now()
    let reused = false
    for (const row of valid) {
      const { gear: disc, hasLock, hasTrash, id, fileId } = row
      let importDisc = disc
      let importId = id
      const matchedId = matchedIds.get(row)
      const match = this.get(matchedId)
      if (match) {
        const isUpgrade = match.level < disc.level
        isUpgrade
          ? result.discs.upgraded.push(disc)
          : result.discs.unchanged.push(disc)
        if (!importId) importId = match.id // always resolve some id
        importDisc = {
          ...disc,
          substats: mergedSubstats(disc, match),
          location: hasEquipment ? disc.location : match.location,
          lock: hasLock ? disc.lock : match.lock,
          trash: hasTrash ? disc.trash : match.trash,
          addedDate: match.addedDate ?? disc.addedDate,
        }
        // Duplicate matching permits shorter substat lists and ignores flags.
        // Only an exact replacement can keep the frozen object and equipment.
        if (
          !isUpgrade &&
          importId === match.id &&
          importDisc.location === match.location &&
          importDisc.addedDate === match.addedDate &&
          importDisc.lock === match.lock &&
          importDisc.trash === match.trash &&
          importDisc.substats.length === match.substats.length &&
          importDisc.substats.every(
            (stat, i) => stat.upgrades === match.substats[i].upgrades
          )
        ) {
          reused = true
          importOrder.add(importId)
          fileIds.set(importId, fileId)
          continue
        }
        importOrder.delete(match.id)
        waiting.delete(match.id)
        this.remove(match.id, false)
      }
      if (!importId) {
        importId = this.generateKey(takenIds)
        takenIds.add(importId)
      } else if (this.get(importId)) {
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
          if (unmatched.delete(importId)) unmatched.add(newId)
          const matchedRow = waiting.get(importId)
          if (matchedRow) {
            waiting.delete(importId)
            waiting.set(newId, matchedRow)
            matchedIds.set(matchedRow, newId)
          }
        }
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

  /** The stored copy that each disc updates, by ID. Each copy is used once. */
  private matchUpload(
    rows: UploadedDisc[],
    hasEquipment: boolean,
    keepNotInImport: boolean
  ) {
    const ranks = copyRanks(hasEquipment, keepNotInImport)
    const matched = new Map<UploadedDisc, string>()
    const unmatched = new Set(this.keys)
    const take = (row: UploadedDisc, copy: ICachedDisc | undefined) => {
      if (!copy) return
      unmatched.delete(copy.id)
      matched.set(row, copy.id)
    }
    const open = () => rows.filter((row) => !matched.has(row))
    const bucketOf = ({ gear }: UploadedDisc) =>
      this.buckets.get(discGroup(gear))
    /** The disc with this ID, if the row can be the same one. */
    const candidate = (row: UploadedDisc, id: string | undefined) => {
      if (!id || !unmatched.has(id)) return undefined
      const mask = bucketOf(row)?.ids.get(id)?.mask
      if (mask === undefined) return undefined
      const copy = this.get(id)!
      return matches(row.gear, copy, statMask(row.gear), mask)
        ? copy
        : undefined
    }
    /** What the Agent of the row wears, if the row can still be the same disc. */
    const worn = (row: UploadedDisc) =>
      candidate(
        row,
        this.database.chars.get(row.gear.location)?.equippedDiscs[
          row.gear.slotKey
        ]
      )
    const takeIdentical = (discs: UploadedDisc[]) =>
      matchIdentical(
        discs,
        this.values.filter(({ id }) => unmatched.has(id)),
        ranks,
        discKey,
        take
      )

    // Better matches of the whole file go first, so that the order of the
    // file can't give a copy to the wrong disc. Identical copies go before
    // shorter ones and upgrades, so that a second upload changes nothing.
    for (const row of rows) take(row, candidate(row, row.id))
    for (const row of open()) {
      const copy = worn(row)
      if (copy && !discStatsChanged(copy, row.gear)) take(row, copy)
    }
    // What the Agent wears goes before an identical disc elsewhere, unless
    // another row is identical to it.
    takeIdentical(open().filter((row) => !worn(row)))
    for (const row of open()) take(row, worn(row))
    takeIdentical(open())
    for (const kind of ['duplicated', 'upgraded'] as const)
      for (const row of open()) {
        const bucket = bucketOf(row)
        if (!bucket) continue
        const { gear } = row
        const copies = this.groupMatches(
          gear,
          bucket,
          bucket.copies(gear),
          unmatched
        )[kind]
        // Without owners in the file, the Agents' discs go before the others,
        // newest first so repeated uploads keep picking the same copy.
        const ordered = hasEquipment
          ? copies
          : [
              ...copies.filter(({ location }) => location).reverse(),
              ...copies.filter(({ location }) => !location),
            ]
        take(
          row,
          preferredCopy(row, ordered, ranks, (a, b) => !discStatsChanged(a, b))
        )
      }
    // Matched rows without IDs (e.g. a full row and a shorter prefix row
    // matching identical stored copies) keep inventory order when swapping
    // changes neither copy's final stats or flags, so repeated uploads stay in
    // the same order.
    const byGroup = new Map<string, UploadedDisc[]>()
    for (const row of rows) {
      if (row.id || !matched.has(row)) continue
      const key = `${discGroup(row.gear)}:${row.gear.level}`
      const group = byGroup.get(key)
      if (group) group.push(row)
      else byGroup.set(key, [row])
    }
    let positions: Map<string, number> | undefined
    const mergedKey = (row: UploadedDisc, copy: ICachedDisc) => {
      const { gear: disc, hasLock, hasTrash } = row
      const substats = mergedSubstats(disc, copy)
      return `${discKey({ ...disc, substats })}:${hasEquipment ? disc.location : copy.location}:${hasLock ? disc.lock : copy.lock}:${hasTrash ? disc.trash : copy.trash}`
    }
    for (const group of byGroup.values()) {
      if (group.length < 2) continue
      positions ??= new Map(this.keys.map((id, i) => [id, i]))
      group.forEach((b, i) => {
        for (const a of group.slice(0, i)) {
          const idA = matched.get(a)!
          const idB = matched.get(b)!
          if (positions!.get(idA)! < positions!.get(idB)!) continue
          const copyA = this.get(idA)!
          const copyB = this.get(idB)!
          if (
            matches(a.gear, copyB, statMask(a.gear), statMask(copyB)) &&
            matches(b.gear, copyA, statMask(b.gear), statMask(copyA)) &&
            mergedKey(a, copyA) === mergedKey(b, copyA) &&
            mergedKey(b, copyB) === mergedKey(a, copyB)
          ) {
            matched.set(a, idB)
            matched.set(b, idA)
          }
        }
      })
    }
    return matched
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
