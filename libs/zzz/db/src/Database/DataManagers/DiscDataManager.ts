import type { IDisc } from '@genshin-optimizer/zzz/zood'
import { parseStoredDisc, validateDisc } from '@genshin-optimizer/zzz/zood'
import type { ICachedDisc } from '../../Interfaces'
import type { ZzzDatabase } from '../Database'
import { EquipmentDataManager } from '../DataManager'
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
  get buckets() {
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
      if (parsed.unknown) {
        this.skipped.set(key, raw)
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
  override remove(
    key: string,
    notify = true,
    keepLink = false
  ): ICachedDisc | undefined {
    if (!this.database.canEditInventory()) return
    const old = this.get(key)
    if (!this.merging && old) this.database.generatedBuildList.removeDisc(key)
    const disc = super.remove(key, notify, keepLink)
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
  batchMerge<T>(merge: () => T): T {
    this.merging = true
    try {
      return merge()
    } finally {
      this.merging = false
    }
  }
  // Match the order of the old replacement path, including when a scanner
  // consumes duplicate copies in reverse order. Only rebuild a reordered map.
  restoreImportOrder(order: Set<string>) {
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

  groupMatches(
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
