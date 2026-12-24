import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { IDisc, IWengine } from '@genshin-optimizer/zzz/zood'
import type { IZZZDatabase } from '../Interfaces'
import type { ZzzDatabase } from './Database'
import type { DataManager } from './DataManager'
import type { GeneratedBuildList } from './DataManagers/GeneratedBuildListDataManager'
import type { OptConfig } from './DataManagers/OptConfigDataManager'
import type { Team } from './DataManagers/TeamDataManager'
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

const configIds = (teams: Iterable<Pick<Team, 'teammates'>>) =>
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

  const stored: Source = {
    config: (id) => optConfigs.get(id),
    list: (id) => generatedBuildList.get(id),
  }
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
    else if (content(db, old, stored) === content(db, team, uploaded)) {
      counts.unchanged.push(key)
      continue
    } else if (result.keepNotInImport) {
      counts.kept.push(key)
      continue
    } else counts.replaced.push(key)
    incoming.set(key, team)
  }
  counts.notInImport = teams.size + counts.new.length - squads.size

  // Replaced squads take their settings and results with them, unless other
  // squads use the same ones.
  const [replaced, staying] = [true, false].map((replaced) =>
    teams.entries
      .filter(([key]) => incoming.has(key) === replaced)
      .map(([, team]) => team)
  )
  const oldConfigs = configIds(replaced)
  for (const id of configIds(staying)) oldConfigs.delete(id)
  const oldLists = listIds([...oldConfigs].map((id) => optConfigs.get(id)))
  for (const id of listIds(
    optConfigs.entries.flatMap(([id, config]) =>
      oldConfigs.has(id) ? [] : config
    )
  ))
    oldLists.delete(id)

  const newConfigIds = assignIds(
    optConfigs,
    configs,
    configIds(incoming.values()),
    readReferences(zood[teams.dataKey]),
    oldConfigs
  )
  const newLists = listIds(
    [...newConfigIds.keys()].map((id) => configs.get(id))
  )
  const newListIds = assignIds(
    generatedBuildList,
    lists,
    newLists,
    listIds(configs.values()),
    oldLists
  )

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
      charMeta.set(key, row)
      if (
        old?.description &&
        old.description !== charMeta.get(key).description &&
        !squads.replacedNotes.includes(key)
      )
        squads.replacedNotes.push(key)
    }
    // The entry can exist without a note, for sections the player collapsed.
    else if (!old.description)
      charMeta.set(key, { description: row.description })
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

/**
 * The stored ID for each record of the file that will be stored: those that
 * are `needed`, and those that nothing in the file uses if their ID is free.
 * The latter is for complete backups. Giving them other IDs would add them
 * again on each upload.
 */
function assignIds<T>(
  manager: DataManager<string, 'optConfigs' | 'generatedBuildList', T, T>,
  records: Records<T>,
  needed: ReadonlySet<string>,
  used: ReadonlySet<unknown>,
  replaced: ReadonlySet<string>
) {
  const ids = new Map<string, string>()
  const taken = new Set([...manager.keys, ...records.keys()])
  for (const id of records.keys()) {
    const isFree =
      // A reload only finds records whose ID has this prefix.
      id.startsWith(`${manager.goKeySingle}_`) &&
      (!manager.get(id) || replaced.has(id))
    if (!needed.has(id) && (used.has(id) || !isFree)) continue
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

/** A squad with everything that belongs to it, to compare without IDs. */
function content(db: ZzzDatabase, team: Team, { config, list }: Source) {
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
