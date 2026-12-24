import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { IDisc, IWengine } from '@genshin-optimizer/zzz/zood'
import type { IZZZDatabase } from '../Interfaces'
import type { ZzzDatabase } from './Database'
import type { DataManager } from './DataManager'
import type { GeneratedBuildList } from './DataManagers/GeneratedBuildListDataManager'
import {
  defaultOptConfig,
  type OptConfig,
} from './DataManagers/OptConfigDataManager'
import { initialTeam, type Team } from './DataManagers/TeamDataManager'
import type { ImportResult } from './exim'

type Records<T> = ReadonlyMap<string, T>
/** Squads refer to their search settings, and those to their saved results. */
type Source = {
  config: (id: string | undefined) => OptConfig | undefined
  list: (id: string | undefined) => GeneratedBuildList | undefined
}

/** The rows by ID. As with Agents, the last valid row of an ID counts. */
function readRows<T>(
  rows: unknown,
  read: (row: Record<string, unknown>, id: string) => T | undefined
): Map<string, T> {
  const records = new Map<string, T>()
  if (Array.isArray(rows))
    for (const row of rows) {
      const id = row?.id
      const record = typeof id === 'string' && id ? read(row, id) : undefined
      if (record) records.set(id, record)
    }
  return records
}

export const configIds = (teams: Iterable<Pick<Team, 'teammates'>>) =>
  new Set(
    [...teams].flatMap(({ teammates }) =>
      teammates.flatMap(({ optConfigId }) => optConfigId ?? [])
    )
  )
const listIds = (configs: Iterable<OptConfig | undefined>) =>
  new Set([...configs].flatMap((config) => config?.generatedBuildListId ?? []))

/**
 * Imports squads with their search settings and saved results, and notes.
 * Call it once all gear in the file has its final ID.
 *
 * IDs of settings and results are counters, so in the file they can mean
 * those of a different Agent. They only connect the records of one database.
 */
export function importSquads(
  db: ZzzDatabase,
  zood: IZZZDatabase,
  result: ImportResult
) {
  importNotes(db, zood, result)

  const { teams, optConfigs, generatedBuildList } = db
  const isEmpty = !teams.size && !optConfigs.size && !generatedBuildList.size
  const lists = readRows(zood[generatedBuildList.dataKey], (row) =>
    generatedBuildList.readUpload(row, result)
  )
  const configs = readRows(zood[optConfigs.dataKey], (row) => {
    const config = optConfigs.validate(row)
    const id = row['generatedBuildListId']
    return (
      config && {
        ...config,
        generatedBuildListId:
          typeof id === 'string' && lists.has(id) ? id : undefined,
      }
    )
  })
  const squads = readRows(zood[teams.dataKey], (row, key) =>
    teams.readUpload(row, key as CharacterKey, configs)
  ) as Map<CharacterKey, Team>

  const uploaded: Source = {
    config: (id) => configs.get(id ?? ''),
    list: (id) => lists.get(id ?? ''),
  }
  const counts = result.squads
  counts.import = squads.size
  counts.beforeMerge = teams.size
  const incoming = new Map<CharacterKey, Team>()
  for (const [key, team] of squads) {
    const old = teams.get(key)
    if (!old) counts.new.push(key)
    else if (storedKey(db, old) === comparisonKey(db, team, uploaded)) {
      counts.unchanged.push(key)
      continue
    } else if (isUntouchedSquad(db, key)) {
      // The player has no squad for this Agent yet.
      counts.new.push(key)
      counts.beforeMerge--
    } else if (result.keepNotInImport) {
      counts.kept.push(key)
      continue
    } else counts.replaced.push(key)
    incoming.set(key, team)
  }
  counts.notInImport = counts.beforeMerge + counts.new.length - squads.size

  // Replaced squads take their settings and results with them, unless other
  // squads use the same ones.
  const storedSquads = (replaced: boolean) =>
    teams.entries
      .filter(([key]) => incoming.has(key) === replaced)
      .map(([, team]) => team)
  const oldConfigs = configIds(storedSquads(true))
  for (const id of configIds(storedSquads(false))) oldConfigs.delete(id)
  const oldLists = listIds([...oldConfigs].map((id) => optConfigs.get(id)))
  for (const id of listIds(
    optConfigs.entries.flatMap(([id, config]) =>
      oldConfigs.has(id) ? [] : config
    )
  ))
    oldLists.delete(id)

  // Records that nothing in the file uses only matter to restore a complete
  // backup. In a slot with squads they would pile up with each file.
  const newConfigs = configIds(incoming.values())
  if (isEmpty) {
    const used = readReferences(zood[teams.dataKey])
    for (const id of configs.keys()) if (!used.has(id)) newConfigs.add(id)
  }
  const newLists = listIds([...newConfigs].map((id) => configs.get(id)))
  if (isEmpty) {
    const used = listIds(configs.values())
    for (const id of lists.keys()) if (!used.has(id)) newLists.add(id)
  }
  const newConfigIds = assignIds(optConfigs, configs, newConfigs, oldConfigs)
  const newListIds = assignIds(generatedBuildList, lists, newLists, oldLists)

  // In the order of the file, so that a restored backup is the same again.
  for (const [id, list] of lists)
    if (newListIds.has(id))
      generatedBuildList.replace(newListIds.get(id)!, list)
  for (const [id, config] of configs)
    if (newConfigIds.has(id))
      optConfigs.replace(newConfigIds.get(id)!, {
        ...config,
        generatedBuildListId: newListIds.get(config.generatedBuildListId ?? ''),
      })
  for (const [key, team] of incoming)
    teams.replace(key, {
      ...team,
      teammates: team.teammates.map(({ characterKey, optConfigId }) => ({
        characterKey,
        optConfigId: newConfigIds.get(optConfigId ?? ''),
      })),
    })
  removeUnclaimed(optConfigs, oldConfigs, newConfigIds)
  removeUnclaimed(generatedBuildList, oldLists, newListIds)
}

function importNotes(
  { charMeta }: ZzzDatabase,
  zood: IZZZDatabase,
  { keepNotInImport, squads }: ImportResult
) {
  const rows = zood[charMeta.dataKey]
  if (!Array.isArray(rows)) return
  for (const row of rows) {
    const key = row?.id as CharacterKey | undefined
    if (!key) continue
    const old = charMeta.data[key]
    if (!old || !keepNotInImport) {
      // Files leave out what was never set, which `set` would keep.
      charMeta.set(key, { keepGear: undefined, ...row })
      if (
        old?.description &&
        old.description !== charMeta.get(key).description &&
        !squads.replacedNotes.includes(key)
      )
        squads.replacedNotes.push(key)
    }
    // Only adds what the player never set. The entry can exist without a note,
    // for collapsed sections or kept gear.
    else {
      const description = old.description || row.description
      const keepGear = old.keepGear ?? row.keepGear
      if (description !== old.description || keepGear !== old.keepGear)
        charMeta.set(key, { description, keepGear })
    }
  }
}

/** The settings that any squad in the file uses, even one that isn't valid. */
function readReferences(teams: unknown): Set<unknown> {
  const ids = new Set<unknown>()
  if (Array.isArray(teams))
    for (const team of teams)
      if (Array.isArray(team?.teammates))
        for (const teammate of team.teammates) ids.add(teammate?.optConfigId)
  return ids
}

/** The stored ID for each `needed` record. It keeps its own if that is free. */
function assignIds<T>(
  manager: DataManager<string, 'optConfigs' | 'generatedBuildList', T, T>,
  records: Records<T>,
  needed: ReadonlySet<string>,
  replaced: ReadonlySet<string>
) {
  const ids = new Map<string, string>()
  const taken = new Set([...manager.keys, ...records.keys()])
  for (const id of records.keys()) {
    if (!needed.has(id)) continue
    const isFree =
      manager.canReload(id) && (!manager.get(id) || replaced.has(id))
    const storedId = isFree ? id : manager.generateKey(taken)
    taken.add(storedId)
    ids.set(id, storedId)
  }
  return ids
}

function removeUnclaimed(
  manager: { remove(id: string): unknown },
  old: ReadonlySet<string>,
  claimed: Records<string>
) {
  const ids = new Set(claimed.values())
  for (const id of old) if (!ids.has(id)) manager.remove(id)
}

/** Without IDs, identical copies are the same. Moving or locking is no change. */
function gearStats(gear: (IDisc | IWengine) | undefined) {
  return (
    gear && { ...gear, location: undefined, lock: undefined, trash: undefined }
  )
}

/**
 * Whether the player never changed this Agent's squad or its search settings.
 * The app creates them by itself when it opens the Agent's sheet or Optimize.
 */
export function isUntouchedSquad(db: ZzzDatabase, key: CharacterKey) {
  const stored = db.teams.get(key)
  if (!stored) return false
  const current = storedKey(db, stored)
  return [undefined, defaultOptConfig(key)].some(
    (config) =>
      current ===
      comparisonKey(db, initialTeam(key), {
        config: () => config,
        list: () => undefined,
      })
  )
}

const storedKey = (db: ZzzDatabase, team: Team) =>
  comparisonKey(db, team, {
    config: (id) => db.optConfigs.get(id),
    list: (id) => db.generatedBuildList.get(id),
  })

/** Equal for squads with the same settings, results and gear, whatever their IDs. */
function comparisonKey(db: ZzzDatabase, team: Team, { config, list }: Source) {
  const teammates = team.teammates.map(({ characterKey, optConfigId }) => {
    const settings = config(optConfigId)
    const results = list(settings?.generatedBuildListId)
    return {
      characterKey,
      settings: settings && {
        ...db.optConfigs.deCache(settings),
        generatedBuildListId: undefined,
      },
      results: results && {
        ...db.generatedBuildList.deCache(results),
        builds: results.builds.map(({ value, wengineId, discIds }) => ({
          value,
          wengine: gearStats(db.wengines.storedValue(wengineId ?? '')),
          discs: Object.values(discIds).map((id) =>
            gearStats(db.discs.storedValue(id ?? ''))
          ),
        })),
      },
    }
  })
  return JSON.stringify(
    { ...db.teams.deCache(team), teammates },
    // The order of the keys means nothing.
    (_key, value) =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(
            Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))
          )
        : value
  )
}
