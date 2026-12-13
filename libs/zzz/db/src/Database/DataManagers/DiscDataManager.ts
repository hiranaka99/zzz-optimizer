import { deepFreeze } from '@genshin-optimizer/common/util'
import type { IDisc } from '@genshin-optimizer/zzz/zood'
import { validateDisc } from '@genshin-optimizer/zzz/zood'
import type {
  ICachedDisc,
  IZenlessObjectDescription,
  IZZZDatabase,
} from '../../Interfaces'
import type { ZzzDatabase } from '../Database'
import { EquipmentDataManager } from '../DataManager'
import type { ImportResult } from '../exim'

// Keep IDs in inventory order and look up the current disc when matching.
// Each scan owns its buckets, so consuming IDs never changes the inventory.
function indexDiscCandidates(discs: readonly ICachedDisc[]) {
  const buckets = new Map<string, Set<string>>()
  function candidatesFor({ setKey, rarity, slotKey, mainStatKey }: IDisc) {
    const key = `${setKey}:${rarity}:${slotKey}:${mainStatKey}`
    let ids = buckets.get(key)
    if (!ids) {
      ids = new Set()
      buckets.set(key, ids)
    }
    return ids
  }
  for (const disc of discs) candidatesFor(disc).add(disc.id)
  return candidatesFor
}

export class DiscDataManager extends EquipmentDataManager<
  'discs',
  ICachedDisc,
  IDisc
> {
  constructor(database: ZzzDatabase) {
    super(database, 'discs')
  }
  override validate(obj: unknown): IDisc | undefined {
    return validateDisc(obj)
  }
  override toCache(storageObj: IDisc, id: string): ICachedDisc | undefined {
    // Generate cache fields
    const newDisc = { ...storageObj, id } as ICachedDisc

    // Check relations and update equipment
    const oldDisc = super.get(id)
    if (
      oldDisc &&
      (oldDisc.slotKey !== newDisc.slotKey ||
        oldDisc.setKey !== newDisc.setKey ||
        oldDisc.rarity !== newDisc.rarity ||
        oldDisc.mainStatKey !== newDisc.mainStatKey)
    )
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
    } else
      newDisc.location &&
        this.database.chars.triggerCharacter(newDisc.location, 'update')

    return newDisc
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
    }
  }

  new(value: IDisc): string {
    const id = this.generateKey()
    this.set(id, value)
    return id
  }
  // Imports remap original IDs once, after all collisions have been resolved.
  private merging = false
  override remove(key: string, notify = true): ICachedDisc | undefined {
    if (!this.database.canEditInventory()) return
    if (!this.merging && this.get(key))
      this.database.generatedBuildList.remapDiscIds(new Map([[key, undefined]]))
    const disc = super.remove(key, notify)
    if (disc)
      disc.location &&
        this.database.chars.setEquippedDisc(disc.location, disc.slotKey, '')
    return disc
  }
  override importZOOD(
    zood: IZenlessObjectDescription & IZZZDatabase,
    result: ImportResult
  ) {
    this.prepareImport(zood.discs)(this, result)
  }
  prepareImport(rows: IDisc[] | undefined) {
    // Only valid rows can signal a full inventory or supply equipment.
    const discs = Array.isArray(rows) ? rows : []
    const valid: { disc: IDisc; id?: string }[] = []
    const invalid: IDisc[] = []
    for (const row of discs) {
      const disc = this.validate(row)
      if (disc)
        valid.push({ disc: deepFreeze(disc, 3), id: (row as ICachedDisc).id })
      else invalid.push(row)
    }
    return (target: DiscDataManager, result: ImportResult) => {
      result.discs.import = valid.length + invalid.length
      if (invalid.length) result.discs.invalid = structuredClone(invalid)
      target.merging = true
      try {
        target.mergeDiscs(valid, result)
      } finally {
        target.merging = false
      }
    }
  }
  private mergeDiscs(
    valid: { disc: IDisc; id?: string }[],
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

    const candidatesFor = result.ignoreDups
      ? undefined
      : indexDiscCandidates(this.values)
    const hasEquipment = valid.some(({ disc }) => disc.location)
    const importOrder = new Set<string>()
    let reused = false
    for (const { disc, id } of valid) {
      let importDisc = disc
      let importId = id
      let matchedId: string | undefined
      if (candidatesFor) {
        const candidates = candidatesFor(disc)
        // Native exports usually retain the ID, which wins over every other
        // candidate even when there are many identical copies.
        const exact =
          id && candidates.has(id) ? this.findDups(disc, [id]) : undefined
        const { duplicated, upgraded } =
          exact && (exact.duplicated.length || exact.upgraded.length)
            ? exact
            : this.findDups(disc, candidates)
        if (duplicated[0] || upgraded[0]) {
          // Favor upgrades with the same location, else use 1st dupe
          const [match, isUpgrade] =
            hasEquipment &&
            disc.location &&
            upgraded[0]?.location === disc.location
              ? [upgraded[0], true]
              : duplicated[0]
                ? [duplicated[0], false]
                : [upgraded[0], true]
          isUpgrade
            ? result.discs.upgraded.push(disc)
            : result.discs.unchanged.push(disc)
          candidates.delete(match.id)
          matchedId = match.id
          unmatched.delete(match.id)

          if (!importId) importId = match.id // always resolve some id
          importDisc = {
            ...disc,
            location: hasEquipment ? disc.location : match.location,
          }
          // Duplicate matching permits shorter substat lists and ignores flags.
          // Only an exact replacement can keep the frozen object and equipment.
          if (
            !isUpgrade &&
            importId === match.id &&
            importDisc.location === match.location &&
            disc.lock === match.lock &&
            disc.trash === match.trash &&
            disc.substats.length === match.substats.length &&
            disc.substats.every(
              (stat, i) => stat.upgrades === match.substats[i].upgrades
            )
          ) {
            reused = true
            importOrder.add(importId)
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
            if (unmatched.delete(importId)) {
              unmatched.add(newId)
              const candidates = candidatesFor?.(displaced)
              candidates?.delete(importId)
              candidates?.add(newId)
            }
          }
        }
      } else {
        importId = this.generateKey(takenIds)
        takenIds.add(importId)
      }
      if (matchedId && matchedId !== importId)
        moveReference(matchedId, importId)
      this.setValidated(importId, importDisc, matchedId ? 'update' : 'new')
      importOrder.add(importId)
    }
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
      this.cachedKeys = this.cachedValues = this.cachedEntries = undefined
      return
    }
  }
  findDuplicateGroups(
    discs: readonly ICachedDisc[] = this.values
  ): ICachedDisc[][] {
    const candidatesFor = indexDiscCandidates(discs)
    const groups: ICachedDisc[][] = []
    for (const disc of discs) {
      // Each row compares its leading copy with all later copies, even
      // when they also appear in a previous row.
      const ids = candidatesFor(disc)
      ids.delete(disc.id)
      if (!ids.size) continue
      const { duplicated } = this.findDups(disc, ids)
      if (duplicated.length) groups.push([disc, ...duplicated])
    }
    return groups
  }

  findDups(
    editorDisc: IDisc,
    idList: Iterable<string> = this.keys
  ): { duplicated: ICachedDisc[]; upgraded: ICachedDisc[] } {
    const {
      setKey,
      rarity,
      level = 0,
      slotKey,
      mainStatKey,
      substats = [],
    } = editorDisc

    const candidates: ICachedDisc[] = []
    for (const id of idList) {
      const candidate = this.get(id)
      if (
        candidate &&
        setKey === candidate.setKey &&
        rarity === candidate.rarity &&
        slotKey === candidate.slotKey &&
        mainStatKey === candidate.mainStatKey &&
        level >= candidate.level &&
        substats.every(
          (substat, i) =>
            !candidate.substats[i]?.key || // Candidate doesn't have anything on this slot
            (substat.key === candidate.substats[i]?.key && // Or editor simply has better substat
              substat.upgrades >= candidate.substats[i]?.upgrades)
        )
      )
        candidates.push(candidate)
    }

    // Strictly upgraded disc
    const upgraded = candidates
      .filter(
        (candidate) =>
          level > candidate.level &&
          (Math.floor(level / 3) === Math.floor(candidate.level / 3) // Check for extra rolls
            ? substats.every(
                (
                  substat,
                  i // Has no extra roll
                ) =>
                  substat.key === candidate.substats[i]?.key &&
                  substat.upgrades === candidate.substats[i]?.upgrades
              )
            : substats.some(
                (
                  substat,
                  i // Has extra rolls
                ) =>
                  candidate.substats[i]?.key
                    ? substat.upgrades > candidate.substats[i]?.upgrades // Extra roll to existing substat
                    : substat.key // Extra roll to new substat
              ))
      )
      .sort((candidates) =>
        candidates.location === editorDisc.location ? -1 : 1
      )
    // Strictly duplicated disc
    const duplicated = candidates
      .filter(
        (candidate) =>
          level === candidate.level &&
          substats.every(
            (substat, i) =>
              substat.key === candidate.substats[i]?.key &&
              candidate.substats.some(
                (candidateSubstat) =>
                  substat.key === candidateSubstat.key && // Or same slot
                  substat.upgrades === candidateSubstat.upgrades
              )
          )
      )
      .sort((candidates) =>
        candidates.location === editorDisc.location ? -1 : 1
      )
    return { duplicated, upgraded }
  }
}

// Re-export validation functions for backward compatibility
// The schemas are now the single source of truth in zood
export {
  validateDisc,
  validateDiscWithErrors as validateDiscBasedOnRarity,
} from '@genshin-optimizer/zzz/zood'
