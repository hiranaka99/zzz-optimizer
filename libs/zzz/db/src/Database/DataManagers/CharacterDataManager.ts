import type { TriggerString } from '@genshin-optimizer/common/database'
import {
  deepFreeze,
  objKeyMap,
  shallowCompareObj,
} from '@genshin-optimizer/common/util'
import type { CharacterKey, DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import type { ICharacter } from '@genshin-optimizer/zzz/zood'
import { keyRejectReasons, parseCharacter } from '@genshin-optimizer/zzz/zood'
import type {
  ICachedCharacter,
  IZenlessObjectDescription,
  IZZZDatabase,
} from '../../Interfaces'
import type { ZzzDatabase } from '../Database'
import { DataManager } from '../DataManager'
import { type ImportResult, takeKnownRows } from '../exim'

export class CharacterDataManager extends DataManager<
  CharacterKey,
  'characters',
  ICachedCharacter,
  ICharacter
> {
  constructor(database: ZzzDatabase) {
    super(database, 'characters')
  }
  // During construction there are no observers. Keep each Agent mutable
  // until all gear managers have resolved occupants, then freeze it once.
  private attaching = false
  attachEquipment(hydrate: () => void) {
    this.attaching = true
    try {
      hydrate()
    } finally {
      this.attaching = false
      for (const key of this.keys) deepFreeze(this.get(key))
    }
  }
  protected override cache(key: CharacterKey, character: ICachedCharacter) {
    super.cache(key, character, this.attaching ? 0 : 6)
  }
  override validate(obj: unknown) {
    return parseCharacter(obj)
  }
  importZOOD(
    zood: IZenlessObjectDescription & IZZZDatabase,
    result: ImportResult
  ) {
    const characters = takeKnownRows<ICharacter>(
      zood['characters'],
      (row) => keyRejectReasons('characterKey', row),
      result.characters
    )
    // There is only one of each Agent, so the key says which one a row means.
    for (const row of characters) this.set(row.key, row)
  }
  /**
   * Call before an import. Gear adds its owner if the Agent is missing, so the
   * returned function counts the Agents once all gear is imported.
   */
  trackImport(rows: unknown) {
    const before = new Map(this.entries)
    const inFile = new Set<unknown>(
      Array.isArray(rows) ? rows.map((row) => row?.key) : []
    )
    return (result: ImportResult['characters']) => {
      result.beforeMerge = before.size
      for (const [key, cached] of this.entries) {
        const agent = this.deCache(cached)
        const old = before.get(key)
        if (!old) result.new.push(agent)
        else if (!shallowCompareObj(this.deCache(old), agent))
          result.update.push(agent)
        else if (inFile.has(key)) result.unchanged.push(agent)
        else result.notInImport++
      }
      result.import = this.size - result.notInImport + result.invalid.length
    }
  }
  protected override setValidated(
    key: CharacterKey,
    value: ICharacter,
    reason: 'new' | 'update'
  ) {
    // Planning may introduce a teammate who isn't in the captured roster.
    if (
      !this.database.isCurrent() ||
      (this.get(key) && !this.database.canEditInventory())
    )
      return false
    return super.setValidated(key, value, reason)
  }

  override toCache(storageObj: ICharacter, id: CharacterKey): ICachedCharacter {
    const oldChar = this.get(id)
    return {
      // Gear managers attach equipment after the character is created.
      equippedDiscs:
        oldChar?.equippedDiscs ?? objKeyMap(allDiscSlotKeys, () => ''),
      equippedWengine: oldChar?.equippedWengine ?? '',
      ...storageObj,
    }
  }
  override deCache({
    equippedDiscs,
    equippedWengine,
    ...character
  }: ICachedCharacter): ICharacter {
    return character
  }
  private updateEquipment(key: CharacterKey, character: ICachedCharacter) {
    this.cache(key, character)
    this.trigger(key, 'update', character)
  }
  // These overrides allow CharacterKey to be used as id.
  // This assumes we only support one copy of a character in a DB.
  override toStorageKey(key: string): string {
    return `${this.goKeySingle}_${key}`
  }
  override toCacheKey(key: string): CharacterKey {
    return key.split(`${this.goKeySingle}_`)[1] as CharacterKey
  }

  getOrCreate(key: CharacterKey): ICachedCharacter {
    if (!this.get(key)) {
      this.setNeeded(key, initialCharacterData(key))
    }
    return this.get(key) as ICachedCharacter
  }

  // hasDup(char: ICharacter, isSro: boolean) {
  //   const db = this.getStorage(char.key)
  //   if (!db) return false
  //   if (isSro) {
  //     return JSON.stringify(db) === JSON.stringify(char)
  //   } else {
  //     let {
  //       key,
  //       level,
  //       eidolon,
  //       ascension,
  //       basic,
  //       skill,
  //       ult,
  //       talent,
  //       bonusAbilities,
  //       statBoosts,
  //     } = db
  //     const dbSr = {
  //       key,
  //       level,
  //       eidolon,
  //       ascension,
  //       basic,
  //       skill,
  //       ult,
  //       talent,
  //       bonusAbilities,
  //       statBoosts,
  //     }
  //     ;({
  //       key,
  //       level,
  //       eidolon,
  //       ascension,
  //       basic,
  //       skill,
  //       ult,
  //       talent,
  //       bonusAbilities,
  //       statBoosts,
  //     } = char)
  //     const charSr = {
  //       key,
  //       level,
  //       eidolon,
  //       ascension,
  //       basic,
  //       skill,
  //       ult,
  //       talent,
  //       bonusAbilities,
  //       statBoosts,
  //     }
  //     return JSON.stringify(dbSr) === JSON.stringify(charSr)
  //   }
  // }
  triggerCharacter(key: CharacterKey, reason: TriggerString) {
    this.trigger(key, reason, this.get(key))
  }

  override remove(key: CharacterKey): ICachedCharacter | undefined {
    if (!this.database.canEditInventory()) return
    const char = this.get(key)
    if (!char) return undefined
    return this.database.dbMeta.batchEdits(() => {
      for (const discKey of Object.values(char.equippedDiscs)) {
        const disc = this.database.discs.get(discKey)
        if (discKey && disc && disc.location === key)
          this.database.discs.setCached(discKey, { ...disc, location: '' })
      }
      const wengine = this.database.wengines.get(char.equippedWengine)
      if (char.equippedWengine && wengine && wengine.location === key)
        this.database.wengines.setCached(char.equippedWengine, {
          ...wengine,
          location: '',
        })
      const { generatedBuildList } = this.database
      for (const { id } of generatedBuildList.savedBuilds(key))
        generatedBuildList.remove(id)

      return super.remove(key)
    })
  }

  /**
   * **Caution**:
   * This does not update the `location` on wengine
   * This function should be use internally for database to maintain cache on ICharacter.
   */
  setEquippedWengine(
    key: CharacterKey,
    equippedWengine: ICachedCharacter['equippedWengine']
  ) {
    const char = super.get(key)
    if (!char) return
    if (this.attaching) char.equippedWengine = equippedWengine
    else this.updateEquipment(key, { ...char, equippedWengine })
  }

  /**
   * **Caution**:
   * This does not update the `location` on disc
   * This function should be use internally for database to maintain cache on ICachedCharacter.
   */
  setEquippedDisc(key: CharacterKey, slotKey: DiscSlotKey, discId: string) {
    const char = super.get(key)
    if (!char) return
    if (this.attaching) {
      char.equippedDiscs[slotKey] = discId
      return
    }
    const equippedDiscs = { ...char.equippedDiscs, [slotKey]: discId }
    this.updateEquipment(key, { ...char, equippedDiscs })
  }
}

export function initialCharacterData(key: CharacterKey): ICachedCharacter {
  return {
    key,
    level: 60,
    core: 6,
    promotion: 0,
    mindscape: 0,
    potential: 0,
    dodge: 1,
    basic: 1,
    chain: 1,
    special: 1,
    assist: 1,
    equippedDiscs: objKeyMap(allDiscSlotKeys, () => ''),
    equippedWengine: '',
  }
}
