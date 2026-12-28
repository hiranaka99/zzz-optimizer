import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { ICachedCharacter } from '../Interfaces'
import type { ZzzDatabase } from './Database'
import { initialCharacterData } from './DataManagers/CharacterDataManager'
import { configIds, isUntouchedSquad } from './squadImport'

/** Gear counts on its own, so an Agent who wears some can be untouched. */
function isUntouchedAgent({ chars }: ZzzDatabase, key: CharacterKey) {
  const stored = (agent: ICachedCharacter) =>
    JSON.stringify(chars.validate(chars.deCache(agent)))
  return stored(chars.get(key)!) === stored(initialCharacterData(key))
}

/**
 * Whether every record is one that the app creates by itself, such as when the
 * player opens Optimize, and still has its initial values. Records of any other
 * kind always count as the player's.
 */
export function isUntouched(db: ZzzDatabase) {
  if (db.dataManagers.some((manager) => manager.skippedCount > 0)) return false
  if (!db.accountData.isEmpty) return false
  const { chars, teams, optConfigs } = db
  const squads = teams.entries.filter(([key]) => isUntouchedSquad(db, key))
  const untouched = new Map<unknown, ReadonlySet<string>>([
    [chars, new Set(chars.keys.filter((key) => isUntouchedAgent(db, key)))],
    [teams, new Set(squads.map(([key]) => key))],
    [optConfigs, configIds(squads.map(([, team]) => team))],
  ])
  return db.dataManagers.every((manager) =>
    manager.keys.every((key) => untouched.get(manager)?.has(key))
  )
}
