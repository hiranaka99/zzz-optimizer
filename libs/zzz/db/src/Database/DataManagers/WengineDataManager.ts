import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import type { IWengine } from '@genshin-optimizer/zzz/zood'
import { keyRejectReasons, parseWengine } from '@genshin-optimizer/zzz/zood'
import type { IZenlessObjectDescription, IZZZDatabase } from '../../Interfaces'
import type { ICachedWengine } from '../../Interfaces/IDbWengine'
import type { ZzzDatabase } from '../Database'
import { EquipmentDataManager } from '../DataManager'
import { type ImportResult, takeKnownRows } from '../exim'
import { prioritizeLocation } from './prioritizeLocation'

export function wengineStatsChanged(old: IWengine, wengine: IWengine) {
  return (
    old.key !== wengine.key ||
    old.level !== wengine.level ||
    old.modification !== wengine.modification ||
    old.phase !== wengine.phase
  )
}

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
  override importZOOD(
    zood: IZenlessObjectDescription & IZZZDatabase,
    result: ImportResult
  ) {
    const wengines = takeKnownRows(
      zood['wengines'],
      (row) => keyRejectReasons('wengineKey', row),
      result.wengines
    )
    for (const row of result.wengines.invalid)
      result.rejectedIds.wengines.add((row as ICachedWengine | null)?.id)
    super.importZOOD({ ...zood, wengines }, result)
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
