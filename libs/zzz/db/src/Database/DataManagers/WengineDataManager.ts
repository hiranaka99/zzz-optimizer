import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import type { IWengine } from '@genshin-optimizer/zzz/zood'
import { keyRejectReasons, parseWengine } from '@genshin-optimizer/zzz/zood'
import {
  type IZenlessObjectDescription,
  type IZZZDatabase,
  zzzSource,
} from '../../Interfaces'
import type { ICachedWengine } from '../../Interfaces/IDbWengine'
import type { ZzzDatabase } from '../Database'
import { EquipmentDataManager } from '../DataManager'
import {
  type ImportResult,
  namesOwner,
  takeKnownRows,
  type UploadedGear,
} from '../exim'
import { matchIdentical, resolveOwners } from './matchCopies'
import { prioritizeLocation } from './prioritizeLocation'

export function wengineStatsChanged(old: IWengine, wengine: IWengine) {
  return (
    old.key !== wengine.key ||
    old.level !== wengine.level ||
    old.modification !== wengine.modification ||
    old.phase !== wengine.phase
  )
}

/** A valid W-Engine from a file. */
type UploadedWengine = UploadedGear<IWengine>

const sameAgent = (a: IWengine, b: IWengine) =>
  !!a.location && a.location === b.location

export class WengineDataManager extends EquipmentDataManager<
  'wengines',
  ICachedWengine,
  IWengine
> {
  constructor(database: ZzzDatabase) {
    super(database, 'wengines')
  }

  override validate(obj: unknown): IWengine | undefined {
    return parseWengine(obj)
  }
  importZOOD(
    zood: IZenlessObjectDescription & IZZZDatabase,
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
      this.uploadedGear(row, this.validate(row)!, native)
    )
    resolveOwners(rows)
    this.mergeWengines(rows, known.some(namesOwner), result)
  }
  private mergeWengines(
    rows: UploadedWengine[],
    hasEquipment: boolean,
    result: ImportResult
  ) {
    const counts = result.wengines
    counts.beforeMerge = this.size
    const matches = result.ignoreDups
      ? new Map<UploadedWengine, ICachedWengine>()
      : this.matchUpload(rows, hasEquipment)
    const matchedIds = new Set([...matches.values()].map(({ id }) => id))
    const unmatched = this.keys.filter((id) => !matchedIds.has(id))
    // Only a file with valid W-Engines can be a full inventory.
    if (!rows.length || result.keepNotInImport || result.ignoreDups)
      counts.notInImport = unmatched.length
    else
      this.database.generatedBuildList.batchRemovals(() => {
        for (const id of unmatched) this.remove(id)
      })

    const takenIds = new Set(this.keys)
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
        (row.id && !this.get(row.id) ? row.id : this.generateKey(takenIds))
      takenIds.add(id)
      if (row.fileId && !result.wengineIds.has(row.fileId))
        result.wengineIds.set(row.fileId, id)

      const old = this.get(id)
      const location =
        match && !hasEquipment ? match.location : wengine.location
      if (
        old &&
        !wengineStatsChanged(old, wengine) &&
        old.location === location &&
        old.lock === wengine.lock
      )
        continue
      // Moving it directly would hand the new Agent's W-Engine to the old one.
      if (old?.location && location && old.location !== location)
        this.set(id, { location: '' })
      this.setValidated(id, { ...wengine, location }, match ? 'update' : 'new')
    }
  }
  /** The stored copy that each W-Engine updates. Each copy is used once. */
  private matchUpload(rows: UploadedWengine[], hasEquipment: boolean) {
    const matches = new Map<UploadedWengine, ICachedWengine>()
    const unmatched = new Map<WengineKey, Set<string>>()
    for (const { id, key } of this.values) {
      const ids = unmatched.get(key)
      if (ids) ids.add(id)
      else unmatched.set(key, new Set([id]))
    }
    const take = (row: UploadedWengine, copy: ICachedWengine) => {
      unmatched.get(copy.key)?.delete(copy.id)
      matches.set(row, copy)
    }
    const copiesOf = ({ gear }: UploadedWengine) =>
      this.findDups(gear, [...(unmatched.get(gear.key) ?? [])])
    // The smallest upgrade wins, then a free copy. A file without owners says
    // nothing about free copies, so there an Agent's copy wins instead. Last,
    // the lock decides.
    const isBetter = (
      a: ICachedWengine,
      b: ICachedWengine,
      { gear: { lock }, hasLock }: UploadedWengine
    ) =>
      (a.level - b.level ||
        a.modification - b.modification ||
        a.phase - b.phase ||
        (Number(!a.location) - Number(!b.location)) * (hasEquipment ? 1 : -1) ||
        (hasLock ? Number(a.lock === lock) - Number(b.lock === lock) : 0)) > 0
    // Better matches of the whole file go first, so that the order of the
    // file can't give a copy to the wrong W-Engine.
    const pass = (
      accepts: (copy: ICachedWengine, row: UploadedWengine) => boolean
    ) => {
      for (const row of rows) {
        if (matches.has(row)) continue
        const { duplicated, upgraded } = copiesOf(row)
        const match = [...duplicated, ...upgraded]
          .filter((copy) => accepts(copy, row))
          .reduce<ICachedWengine | undefined>(
            (best, copy) => (best && !isBetter(copy, best, row) ? best : copy),
            undefined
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
      this.values.filter(({ key, id }) => unmatched.get(key)?.has(id)),
      hasEquipment,
      ({ key, level, modification, phase }: IWengine) =>
        `${key}:${level}:${modification}:${phase}`,
      take
    )
    pass((copy, { gear }) => sameAgent(copy, gear))
    pass(() => true)
    return matches
  }
  override toCache(
    storageObj: IWengine,
    id: string
  ): ICachedWengine | undefined {
    const newWengine = { ...storageObj, id }
    const oldWengine = super.get(id)
    if (oldWengine && oldWengine.key !== newWengine.key)
      this.database.liveImport.forget(id)
    // During initialization of the database, if you import wengines with location without a corresponding character, the char will be generated here.
    if (newWengine.location !== oldWengine?.location) {
      const prevChar = oldWengine?.location
        ? this.database.chars.getOrCreate(oldWengine.location)
        : undefined
      const newChar = newWengine.location
        ? this.database.chars.getOrCreate(newWengine.location)
        : undefined

      // previously equipped wengine at new location
      const prevWengine = super.get(newChar?.equippedWengine)

      //current prevWengine <-> newChar  && newWengine <-> prevChar
      //swap to prevWengine <-> prevChar && newWengine <-> newChar(outside of this if)

      if (prevWengine)
        super.setCached(prevWengine.id, {
          ...prevWengine,
          location: prevChar?.key ?? '',
        })

      if (newChar)
        this.database.chars.setEquippedWengine(newChar.key, newWengine.id)
      if (prevChar)
        this.database.chars.setEquippedWengine(
          prevChar.key,
          prevWengine?.id ?? ''
        )
    } else if (
      oldWengine &&
      newWengine.location &&
      wengineStatsChanged(oldWengine, newWengine)
    )
      this.database.chars.triggerCharacter(newWengine.location, 'update')
    return newWengine
  }
  override deCache(wengine: ICachedWengine): IWengine {
    const { key, level, modification, phase, location, lock } = wengine
    return { key, level, modification, phase, location, lock }
  }

  new(value: IWengine): string {
    const id = this.generateKey()
    this.set(id, value)
    return id
  }
  override remove(id: string, notify?: boolean): ICachedWengine | undefined {
    if (!this.database.canEditInventory()) return
    if (this.get(id)) this.database.generatedBuildList.removeWengine(id)
    const wengine = super.remove(id, notify)
    if (wengine)
      wengine.location &&
        this.database.chars.setEquippedWengine(wengine.location, '')
    return wengine
  }

  findDups(
    wengine: IWengine,
    idList = this.keys
  ): { duplicated: ICachedWengine[]; upgraded: ICachedWengine[] } {
    const { key, level, modification, phase } = wengine

    const wengines = idList
      .map((id) => this.get(id))
      .filter((a) => a) as ICachedWengine[]
    const candidates = wengines.filter(
      (candidate) =>
        key === candidate.key &&
        level >= candidate.level &&
        modification >= candidate.modification &&
        phase >= candidate.phase
    )

    // Strictly upgraded wengines
    const upgraded = candidates.filter(
      (candidate) =>
        level > candidate.level ||
        modification > candidate.modification ||
        phase > candidate.phase
    )
    // Strictly duplicated wengines
    const duplicated = candidates.filter(
      (candidate) =>
        level === candidate.level &&
        modification === candidate.modification &&
        phase === candidate.phase
    )
    return {
      duplicated: prioritizeLocation(duplicated, wengine.location),
      upgraded: prioritizeLocation(upgraded, wengine.location),
    }
  }
}

export const initialWengine = (key: WengineKey): ICachedWengine => ({
  id: '',
  key,
  level: 60,
  modification: 5,
  phase: 1,
  location: '',
  lock: false,
})
