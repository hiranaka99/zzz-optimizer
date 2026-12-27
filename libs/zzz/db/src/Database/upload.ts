import { deepFreeze, shallowCompareObj } from '@genshin-optimizer/common/util'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import type {
  ICharacter,
  IDisc,
  IWengine,
  RejectReason,
} from '@genshin-optimizer/zzz/schema'
import {
  keyRejectReasons,
  parseUploadedDisc,
} from '@genshin-optimizer/zzz/schema'
import type {
  ICachedDisc,
  ICachedWengine,
  IZenlessObjectDescription,
} from '../Interfaces'
import { zzzSource } from '../Interfaces'
import type { ZzzDatabase } from './Database'
import type { CharacterDataManager } from './DataManagers/CharacterDataManager'
import {
  type DiscDataManager,
  discStatsChanged,
} from './DataManagers/DiscDataManager'
import {
  discGroup,
  discKey,
  matches,
  statMask,
} from './DataManagers/discMatching'
import {
  copyRanks,
  matchIdentical,
  preferredCopy,
  resolveOwners,
} from './DataManagers/matchCopies'
import {
  type WengineDataManager,
  wengineStatsChanged,
} from './DataManagers/WengineDataManager'
import {
  type ImportResult,
  namesOwner,
  newImportResult,
  takeKnownRows,
  type UploadedGear,
  uploadedGear,
} from './exim'
import { migrateZOOD } from './migrateZood'
import { importSquads } from './squadImport'

type UploadedDisc = UploadedGear<IDisc>
type UploadedWengine = UploadedGear<IWengine>

const sameAgent = (a: IWengine, b: IWengine) =>
  !!a.location && a.location === b.location

/** Keeps stored substats that a shorter file row left out. */
function mergedSubstats(disc: IDisc, match: IDisc) {
  if (disc.substats.length >= match.substats.length) return disc.substats
  return match.level < disc.level
    ? [...disc.substats, ...match.substats.slice(disc.substats.length)]
    : match.substats
}

function prepareUpload({ discs, ...metadata }: IZenlessObjectDescription) {
  // Disc validation already creates owned records, including their substats.
  const upload: IZenlessObjectDescription = structuredClone(metadata)
  if (discs !== undefined) upload.discs = discs
  return migrateZOOD(upload)
}

function importCharacters(
  chars: CharacterDataManager,
  zood: IZenlessObjectDescription,
  result: ImportResult
) {
  const characters = takeKnownRows<ICharacter>(
    zood['characters'],
    (row) => keyRejectReasons('characterKey', row),
    result.characters
  )
  // There is only one of each Agent, so the key says which one a row means.
  for (const row of characters) chars.set(row.key, row)
}

/**
 * Call before an import. Gear adds its owner if the Agent is missing, so the
 * returned function counts the Agents once all gear is imported.
 */
function trackCharacterImport(chars: CharacterDataManager, rows: unknown) {
  const before = new Map(chars.entries)
  const inFile = new Set<unknown>(
    Array.isArray(rows) ? rows.map((row) => row?.key) : []
  )
  return (result: ImportResult['characters']) => {
    result.beforeMerge = before.size
    for (const [key, cached] of chars.entries) {
      const agent = chars.deCache(cached)
      const old = before.get(key)
      if (!old) result.new.push(agent)
      else if (!shallowCompareObj(chars.deCache(old), agent))
        result.update.push(agent)
      else if (inFile.has(key)) result.unchanged.push(agent)
      else result.notInImport++
    }
    result.import = chars.size - result.notInImport + result.invalid.length
  }
}

function importWengines(
  wengines: WengineDataManager,
  zood: IZenlessObjectDescription,
  result: ImportResult
) {
  const known = takeKnownRows<IWengine>(
    zood['wengines'],
    (row) => keyRejectReasons('wengineKey', row),
    result.wengines
  ) as ICachedWengine[]
  for (const row of result.wengines.invalid)
    result.rejectedIds.wengines.add((row as ICachedWengine | null)?.id)
  result.wengines.import = known.length + result.wengines.invalid.length
  const native = zood.source === zzzSource
  const rows = known.map((row) =>
    uploadedGear(wengines, row, wengines.validate(row)!, native)
  )
  resolveOwners(rows)
  mergeWengines(wengines, rows, known.some(namesOwner), result)
}

function mergeWengines(
  wengines: WengineDataManager,
  rows: UploadedWengine[],
  hasEquipment: boolean,
  result: ImportResult
) {
  const counts = result.wengines
  counts.beforeMerge = wengines.size
  const matches = result.ignoreDups
    ? new Map<UploadedWengine, ICachedWengine>()
    : matchWengineUpload(wengines, rows, hasEquipment, result.keepNotInImport)
  const matchedIds = new Set([...matches.values()].map(({ id }) => id))
  const unmatched = wengines.keys.filter((id) => !matchedIds.has(id))
  // Only a file with valid W-Engines can be a full inventory.
  if (!rows.length || result.keepNotInImport || result.ignoreDups)
    counts.notInImport = unmatched.length
  else
    wengines.database.generatedBuildList.batchRemovals(() => {
      for (const id of unmatched) wengines.remove(id)
    })

  const takenIds = new Set(wengines.keys)
  for (const { id } of rows) if (id) takenIds.add(id)
  for (const row of rows) {
    const match = matches.get(row)
    const wengine =
      match && !row.hasLock ? { ...row.gear, lock: match.lock } : row.gear
    if (match)
      (wengineStatsChanged(match, wengine)
        ? counts.upgraded
        : counts.unchanged
      ).push(wengine)
    const id =
      match?.id ??
      (row.id && !wengines.get(row.id) && !wengines.isSkipped(row.id)
        ? row.id
        : wengines.generateKey(takenIds))
    takenIds.add(id)
    if (row.fileId && !result.wengineIds.has(row.fileId))
      result.wengineIds.set(row.fileId, id)

    const old = wengines.get(id)
    const location = match && !hasEquipment ? match.location : wengine.location
    if (
      old &&
      !wengineStatsChanged(old, wengine) &&
      old.location === location &&
      old.lock === wengine.lock
    )
      continue
    // Moving it directly would hand the new Agent's W-Engine to the old one.
    if (old?.location && location && old.location !== location)
      wengines.set(id, { location: '' })
    wengines.saveImported(
      id,
      { ...wengine, location },
      match ? 'update' : 'new'
    )
  }
}

/** The stored copy that each W-Engine updates. Each copy is used once. */
function matchWengineUpload(
  wengines: WengineDataManager,
  rows: UploadedWengine[],
  hasEquipment: boolean,
  keepNotInImport: boolean
) {
  const ranks = copyRanks(hasEquipment, keepNotInImport)
  const matches = new Map<UploadedWengine, ICachedWengine>()
  const unmatched = new Map<WengineKey, Set<string>>()
  for (const { id, key } of wengines.values) {
    const ids = unmatched.get(key)
    if (ids) ids.add(id)
    else unmatched.set(key, new Set([id]))
  }
  const take = (row: UploadedWengine, copy: ICachedWengine) => {
    unmatched.get(copy.key)?.delete(copy.id)
    matches.set(row, copy)
  }
  const copiesOf = ({ gear }: UploadedWengine) =>
    wengines.findDups(gear, [...(unmatched.get(gear.key) ?? [])])
  // Better matches of the whole file go first, so that the order of the
  // file can't give a copy to the wrong W-Engine.
  const pass = (
    accepts: (copy: ICachedWengine, row: UploadedWengine) => boolean
  ) => {
    for (const row of rows) {
      if (matches.has(row)) continue
      const { duplicated, upgraded } = copiesOf(row)
      // The smallest upgrade goes first.
      const candidates = [...duplicated, ...upgraded]
        .filter((copy) => accepts(copy, row))
        .sort(
          (a, b) =>
            b.level - a.level ||
            b.modification - a.modification ||
            b.phase - a.phase
        )
      const match = preferredCopy(
        row,
        candidates,
        ranks,
        (a, b) => !wengineStatsChanged(a, b)
      )
      if (match) take(row, match)
    }
  }
  pass((copy, { id }) => copy.id === id)
  pass(
    (copy, { gear }) =>
      !wengineStatsChanged(copy, gear) && sameAgent(copy, gear)
  )
  matchIdentical(
    rows.filter((row) => !matches.has(row)),
    wengines.values.filter(({ key, id }) => unmatched.get(key)?.has(id)),
    ranks,
    ({ key, level, modification, phase }: IWengine) =>
      `${key}:${level}:${modification}:${phase}`,
    take
  )
  pass((copy, { gear }) => sameAgent(copy, gear))
  pass(() => true)
  return matches
}

function prepareDiscImport(
  discsManager: DiscDataManager,
  rows: IDisc[] | undefined,
  native: boolean
) {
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
    const parsed = parseUploadedDisc(row, (r) => discsManager.validate(r))
    // Scanner IDs can conflict with native duplicate resolution.
    if (parsed.disc) {
      // Only this app's own files say when a disc was added.
      if (!native) parsed.disc.addedDate = undefined
      hasEquipment ||= namesOwner(row)
      valid.push(
        uploadedGear(discsManager, row as ICachedDisc, parsed.disc, native)
      )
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
    target.batchMerge(() =>
      mergeDiscs(target, valid, hasEquipment, native, result)
    )
  }
}

function mergeDiscs(
  discs: DiscDataManager,
  valid: UploadedDisc[],
  hasEquipment: boolean,
  native: boolean,
  result: ImportResult
) {
  result.discs.beforeMerge = discs.size
  if (!valid.length) {
    result.discs.notInImport = discs.size
    return
  }

  const takenIds = new Set(discs.keys)
  for (const { id } of valid) if (id) takenIds.add(id)
  const matchedIds = result.ignoreDups
    ? new Map<UploadedDisc, string>()
    : matchDiscUpload(discs, valid, hasEquipment, result.keepNotInImport)
  // The rows by the stored disc that they still have to update.
  const waiting = new Map([...matchedIds].map(([row, id]) => [id, row]))
  const unmatched = new Set(discs.keys.filter((id) => !waiting.has(id)))
  // A collision can move a copy before or after its row is imported. Track
  // saved builds by original ID, independently of remaining candidates.
  const originals = new Map<string, string>()
  if (discs.database.generatedBuildList.size)
    for (const id of discs.keys) originals.set(id, id)
  const changedIds = new Map<string, string | undefined>()
  function moveReference(from: string, to?: string) {
    const original = originals.get(from)
    if (!original) return
    originals.delete(from)
    if (to) originals.set(to, original)
    changedIds.set(original, to)
  }

  // Live Import follows a linked disc by its stored ID, so that must stay.
  const isLinked = (id: string) =>
    discs.database.liveImport.gameId(id) !== undefined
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
    const match = discs.get(matchedId)
    if (match) {
      const isUpgrade = match.level < disc.level
      isUpgrade
        ? result.discs.upgraded.push(disc)
        : result.discs.unchanged.push(disc)
      const linked = isLinked(match.id)
      if (!importId || linked) importId = match.id // always resolve some id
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
      discs.remove(match.id, false, linked)
    }
    if (
      !importId ||
      discs.isSkipped(importId) ||
      (discs.get(importId) && isLinked(importId))
    ) {
      importId = discs.generateKey(takenIds)
      takenIds.add(importId)
    } else if (discs.get(importId)) {
      // `importid` already in use, get a new id
      const newId = discs.generateKey(takenIds)
      takenIds.add(newId)
      if (discs.changeId(importId, newId)) {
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
    if (matchedId && matchedId !== importId) moveReference(matchedId, importId)
    // This app's own file has the date, unless the disc never had one.
    if (!matchedId && !native) importDisc = { ...disc, addedDate: now }
    discs.saveImported(importId, importDisc, matchedId ? 'update' : 'new')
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
      discs.remove(id)
      moveReference(id)
    }
  if (reused) discs.restoreImportOrder(importOrder)
  // Incoming build lists are imported later and already use the file's IDs.
  if (changedIds.size)
    discs.database.generatedBuildList.remapDiscIds(changedIds)
}

/** The stored copy that each disc updates, by ID. Each copy is used once. */
function matchDiscUpload(
  discs: DiscDataManager,
  rows: UploadedDisc[],
  hasEquipment: boolean,
  keepNotInImport: boolean
) {
  const ranks = copyRanks(hasEquipment, keepNotInImport)
  const matched = new Map<UploadedDisc, string>()
  const unmatched = new Set(discs.keys)
  const take = (row: UploadedDisc, copy: ICachedDisc | undefined) => {
    if (!copy) return
    unmatched.delete(copy.id)
    matched.set(row, copy.id)
  }
  const open = () => rows.filter((row) => !matched.has(row))
  const bucketOf = ({ gear }: UploadedDisc) =>
    discs.buckets.get(discGroup(gear))
  /** The disc with this ID, if the row can be the same one. */
  const candidate = (row: UploadedDisc, id: string | undefined) => {
    if (!id || !unmatched.has(id)) return undefined
    const mask = bucketOf(row)?.ids.get(id)?.mask
    if (mask === undefined) return undefined
    const copy = discs.get(id)!
    return matches(row.gear, copy, statMask(row.gear), mask) ? copy : undefined
  }
  /** What the Agent of the row wears, if the row can still be the same disc. */
  const worn = (row: UploadedDisc) =>
    candidate(
      row,
      discs.database.chars.get(row.gear.location)?.equippedDiscs[
        row.gear.slotKey
      ]
    )
  const takeIdentical = (pending: UploadedDisc[]) =>
    matchIdentical(
      pending,
      discs.values.filter(({ id }) => unmatched.has(id)),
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
      const copies = discs.groupMatches(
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
    positions ??= new Map(discs.keys.map((id, i) => [id, i]))
    group.forEach((b, i) => {
      for (const a of group.slice(0, i)) {
        const idA = matched.get(a)!
        const idB = matched.get(b)!
        if (positions!.get(idA)! < positions!.get(idB)!) continue
        const copyA = discs.get(idA)!
        const copyB = discs.get(idB)!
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

function applyImport(
  db: ZzzDatabase,
  zood: IZenlessObjectDescription,
  keepNotInImport: boolean,
  ignoreDups: boolean,
  merge?: ReturnType<typeof prepareDiscImport>
): ImportResult {
  const source = zood.source ?? 'Unknown'
  const result: ImportResult = newImportResult(
    source,
    keepNotInImport,
    ignoreDups
  )

  const countCharacters = trackCharacterImport(db.chars, zood['characters'])
  // Follow updates from disc/wengine to gather import results
  const unfollows = [
    db.discs.followAny((_key, reason, value) =>
      result.discs[reason].push(value)
    ),
    db.wengines.followAny((_key, reason, value) =>
      result.wengines[reason].push(value)
    ),
  ]

  try {
    db.dbMeta.batchEdits(() => {
      // Each manager needs its place in this sequence, also a new one:
      // Agents, then gear, then the squads that refer to both.
      importCharacters(db.chars, zood, result)
      if (merge) merge(db.discs, result)
      else
        prepareDiscImport(
          db.discs,
          zood.discs,
          zood.source === zzzSource
        )(db.discs, result)
      importWengines(db.wengines, zood, result)
      importSquads(db, zood, result)
      db.dataEntries.forEach((de) => de.importZOOD(zood))
    })
  } finally {
    unfollows.forEach((f) => f())
  }
  countCharacters(result.characters)

  return result
}

/** One snapshot per upload. Option changes still match against the live inventory. */
export function prepareZOODPreview(
  db: ZzzDatabase,
  parsed: IZenlessObjectDescription
) {
  const { discs, ...rest } = prepareUpload(parsed)
  const merge = prepareDiscImport(db.discs, discs, rest.source === zzzSource)
  return (keepNotInImport: boolean, ignoreDups: boolean) => {
    const importedDatabase = db.cloneForPreview()
    importedDatabase.liveImport.copyFrom(db.liveImport)
    const importResult = applyImport(
      importedDatabase,
      structuredClone(rest),
      keepNotInImport,
      ignoreDups,
      merge
    )
    return { importedDatabase, importResult }
  }
}

export function previewZOOD(
  db: ZzzDatabase,
  parsed: IZenlessObjectDescription,
  keepNotInImport: boolean,
  ignoreDups: boolean
) {
  return prepareZOODPreview(db, parsed)(keepNotInImport, ignoreDups)
}

export function importZOOD(
  db: ZzzDatabase,
  zood: IZenlessObjectDescription,
  keepNotInImport: boolean,
  ignoreDups: boolean
): ImportResult {
  return applyImport(db, prepareUpload(zood), keepNotInImport, ignoreDups)
}
