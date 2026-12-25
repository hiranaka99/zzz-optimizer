// MIGRATION STEP
// 0. DO NOT change old `migrateVersion` calls
// 1. Add new `migrateVersion` call within `migrateZOOD` function
// 2. Add new `migrateVersion` call within `migrateStorage` function
// 3. Update `currentDBVersion`
// 4. Test on import, and also on version update

import type { DBStorage } from '@genshin-optimizer/common/database'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { TeamConditional } from './DataManagers/TeamDataManager'
import { movedHits } from './movedHits'

export const currentDBVersion = 6

/**
 * Migrate parsed data in `storage` in-place to a parsed data of the latest supported DB version.
 *
 * **CAUTION**
 * Throw an error if `storage` uses unsupported DB version.
 */
export function migrateStorage(storage: DBStorage) {
  const version = storage.getDBVersion()
  if (version > currentDBVersion)
    throw new Error(`Database version ${version} is not supported`)

  function migrateVersion(version: number, cb: () => void) {
    const dbver = storage.getDBVersion()
    if (dbver < version) {
      cb()
      // Update version upon each successful migration, so we don't
      // need to migrate that part again if later parts fail.
      storage.setDBVersion(version)
    }
  }

  migrateVersion(2, () => {
    function migrateData(oldKey: string, newKey: CharacterKey) {
      const keys = storage.keys
      for (const key of keys) {
        if (key === `zzz_character_${oldKey}`) {
          const astra = storage.get(key)
          astra.key = newKey
          storage.set(`zzz_character_${newKey}`, astra)
          storage.remove(`zzz_character_${oldKey}`)
        }
        if (key === `zzz_charOpt_${oldKey}`) {
          const astra = storage.get(key)
          astra.id = newKey

          if (astra.target?.sheet === oldKey) {
            astra.target.sheet = newKey
          }

          if (astra.conditionals) {
            astra.conditionals
              .filter((c: any) => c.src === oldKey)
              .forEach((c: any) => (c.src = newKey))
          }

          storage.set(`zzz_charOpt_${newKey}`, astra)
          storage.remove(`zzz_charOpt_${oldKey}`)
        }
        if (key === `zzz_charMeta_${oldKey}`) {
          const astra = storage.get(key)
          astra.id = newKey
          storage.set(`zzz_charMeta_${newKey}`, astra)
          storage.remove(`zzz_charMeta_${oldKey}`)
        }
        if (key.startsWith('zzz_disc_')) {
          const disc = storage.get(key)
          if (disc.location === oldKey) {
            disc.location = newKey
            storage.set(key, disc)
          }
        }
        if (key.startsWith('zzz_wengine_')) {
          const weng = storage.get(key)
          if (weng.location === oldKey) {
            weng.location = newKey
            storage.set(key, weng)
          }
        }
      }
    }
    migrateData('Astra', 'AstraYao')
    migrateData('QingYi', 'Qingyi')
  })

  migrateVersion(3, () => {
    function migrateCharOpt() {
      const keys = storage.keys
      for (const key of keys) {
        if (key.startsWith('zzz_charOpt_')) {
          const charKey = key.slice('zzz_charOpt_'.length)
          const oldTeam = storage.get(`zzz_team_${charKey}`)
          const charOpt = storage.get(key)
          const charMeta = storage.get(`zzz_charMeta_${charKey}`)

          const {
            critMode,
            bonusStats,
            conditionals,
            enemyStats,
            optConfigId,
            teammates: oldTeammates,
            target,
            ...rest
          } = charOpt
          const frame = {
            multiplier: 1,
            critMode,
            bonusStats,
            conditionals,
            enemyStats,
            tag: target,
          }
          const teammates = [
            { characterKey: charKey, optConfigId },
            ...(oldTeammates ?? []).map((ck: any) => ({
              characterKey: ck,
            })),
          ]

          const team = {
            teammates,
            frames: [frame],
            ...rest,
          }

          storage.set(`zzz_team_${charKey}`, team)
          if (oldTeam) {
            storage.set(`zzz_charMeta_${charKey}`, {
              description: `${charMeta?.description ?? ''}\n\n${JSON.stringify(oldTeam)}`,
            })
          }
          storage.remove(key)
        }
      }
    }

    migrateCharOpt()
  })

  migrateVersion(4, () => {
    for (const key of storage.keys) {
      if (!key.startsWith('zzz_team_')) continue
      const team = storage.get(key)
      migrateTeamFramesToRef(team)
      storage.set(key, team)
    }
  })

  migrateVersion(5, () => {
    for (const key of storage.keys) {
      if (!key.startsWith('zzz_team_')) continue
      const team = storage.get(key)
      if (splitRemielleStores(team)) storage.set(key, team)
    }
  })

  migrateVersion(6, () => {
    for (const key of storage.keys) {
      if (key.startsWith('zzz_team_')) {
        const team = storage.get(key)
        if (moveTeamHits(team)) storage.set(key, team)
      } else if (key.startsWith('zzz_generatedBuildList_')) {
        const list = storage.get(key)
        if (moveSearchedHits(list)) storage.set(key, list)
      }
    }
  })

  if (storage.getString(storage.dbVersionKey) !== String(currentDBVersion))
    storage.setDBVersion(currentDBVersion)
}

/** Moves a saved target in place to its v6 index. Returns whether it moved. */
function moveHit(ref: { sheet?: unknown; name?: unknown } | undefined) {
  if (typeof ref?.name !== 'string') return false
  const [, ability, index] = ref.name.match(/^(.+)_(\d+)$/) ?? []
  const moved = movedHits[ref.sheet as CharacterKey]?.[ability]?.[+index]
  if (moved === undefined) return false
  ref.name = `${ability}_${moved}`
  return true
}

export function moveTeamHits(team: { frames?: any[] } | undefined) {
  if (!Array.isArray(team?.frames)) return false
  return team.frames.filter((frame) => moveHit(frame?.ref)).length > 0
}

export function moveSearchedHits(list: any) {
  const hits = Array.isArray(list?.hits) ? list.hits : []
  const refs = [list?.target, ...hits.map((hit: any) => hit?.ref)]
  return refs.filter(moveHit).length > 0
}

/** Through v4 one count applied to both stores, including explicit zero. */
export function splitRemielleStores(
  team: { frames?: { conditionals?: TeamConditional[] }[] } | undefined
) {
  if (!Array.isArray(team?.frames)) return false
  let changed = false
  for (const frame of team.frames) {
    const rows = frame?.conditionals
    if (!Array.isArray(rows)) continue
    const stored = (name: string) =>
      rows.find((row) => row?.sheet === 'Remielle' && row.condKey === name)
    const count = stored('storedVoidflares')
    if (!count || stored('storedSpecialVoidflares')) continue
    rows.push({ ...count, condKey: 'storedSpecialVoidflares' })
    changed = true
  }
  return changed
}

/** Structural only: v3 frames[].tag bag → frames[].ref. No catalog. */
export function migrateTeamFramesToRef(team: { frames?: any[] } | undefined) {
  if (!team?.frames) return
  for (const frame of team.frames) {
    if (!frame || typeof frame !== 'object') continue
    if (frame.ref) {
      delete frame.tag
      continue
    }
    frame.ref = tagBagToRefShape(frame.tag)
    delete frame.tag
  }
}

function tagBagToRefShape(bag: any) {
  if (!bag || typeof bag !== 'object') return undefined
  if (bag.name) {
    const ref: Record<string, unknown> = {
      sheet: bag.sheet,
      name: bag.name,
      dim: bag.q,
    }
    if (bag['damageType1']) ref['damageType1'] = bag['damageType1']
    if (bag['damageType2']) ref['damageType2'] = bag['damageType2']
    return ref
  }
  if (bag.q && bag.qt) {
    const ref: Record<string, unknown> = {
      sheet: 'stat',
      name: bag.q,
      dim: bag.qt,
    }
    if (bag['attribute']) ref['attribute'] = bag['attribute']
    return ref
  }
  return undefined
}
