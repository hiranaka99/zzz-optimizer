import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import type { IDisc, IWengine } from '@genshin-optimizer/zzz/schema'
import type { IZenlessObjectDescription } from '../Interfaces'
import type { ZzzDatabase } from './Database'
import type { DataManager } from './DataManager'
import {
  type BuildGear,
  type GeneratedBuildList,
  isSavedBuild,
  maxBeforeCopies,
} from './DataManagers/GeneratedBuildListDataManager'
import type { OptConfig } from './DataManagers/OptConfigDataManager'
import {
  initialTeam,
  type Team,
  type TeamUpload,
} from './DataManagers/TeamDataManager'
import { defaultOptConfig } from './defaultOptConfig'
import type { ImportResult } from './exim'

type Records<T> = ReadonlyMap<string, T>
/** Squads refer to their search settings, and those to their search results. */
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
 * Imports squads with their search settings and results, saved builds and notes.
 * Call it once all gear in the file has its final ID.
 *
 * IDs of settings and results are counters, so in the file they can mean
 * those of a different Agent. They only connect the records of one database.
 */
export function importSquads(
  db: ZzzDatabase,
  zood: IZenlessObjectDescription,
  result: ImportResult
) {
  importNotes(db, zood, result)

  const { teams, optConfigs, generatedBuildList } = db
  const isEmpty = !teams.size && !optConfigs.size && !generatedBuildList.size
  // Search results, and saved builds, which no settings may point to.
  const lists = readRows(zood[generatedBuildList.dataKey], (row) =>
    generatedBuildList.readUpload(row, result)
  )
  const resultsIn = (id: unknown) => {
    const list = typeof id === 'string' ? lists.get(id) : undefined
    return isSavedBuild(list) ? undefined : list
  }
  const configs = readRows(zood[optConfigs.dataKey], (row) => {
    const config = optConfigs.validate(row)
    const id = row['generatedBuildListId']
    return (
      config && {
        ...config,
        generatedBuildListId: resultsIn(id) && (id as string),
      }
    )
  })
  const squads = readRows(zood[teams.dataKey], (row, key) =>
    teams.readUpload(row, key as CharacterKey, configs)
  ) as Map<CharacterKey, TeamUpload>

  const uploaded: Source = {
    config: (id) => configs.get(id ?? ''),
    list: resultsIn,
  }
  const counts = result.squads
  counts.import = squads.size
  counts.beforeMerge = teams.size
  const incoming = new Map<CharacterKey, Team>()
  for (const [key, { team, omittedTeammates }] of squads) {
    const old = teams.get(key)
    if (!old) counts.new.push(key)
    else if (storedKey(db, old) === comparisonKey(db, team, uploaded)) {
      counts.unchanged.push(key)
      if (omittedTeammates.length)
        counts.omittedTeammates.push({
          agent: key,
          teammates: omittedTeammates,
        })
      continue
    } else if (isUntouchedSquad(db, key)) {
      // The player has no squad for this Agent yet.
      counts.new.push(key)
      counts.beforeMerge--
    } else if (result.keepNotInImport) {
      counts.kept.push(key)
      continue
    } else counts.replaced.push(key)
    if (omittedTeammates.length)
      counts.omittedTeammates.push({ agent: key, teammates: omittedTeammates })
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
    for (const id of lists.keys())
      if (!used.has(id) && resultsIn(id)) newLists.add(id)
  }
  const saved = newSavedBuilds(db, lists)
  const copies = extraCopies(db, lists, saved)
  for (const id of saved) if (!copies.uploaded.has(id)) newLists.add(id)
  for (const id of copies.stored) oldLists.add(id)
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

/**
 * The saved builds that the slot doesn't have yet. Those of the slot keep their
 * names, which the player may have changed since. A named build counts once for
 * each equal one that is already there.
 */
function newSavedBuilds(db: ZzzDatabase, lists: Records<GeneratedBuildList>) {
  const gearKey = ({ agent, builds }: GeneratedBuildList) =>
    JSON.stringify([agent, buildStats(db, builds[0])])
  const namedKey = (list: GeneratedBuildList) =>
    `${list.savedDate} ${gearKey(list)}`
  const gear = new Set<string>()
  const named = new Map<string, number>()
  for (const list of db.generatedBuildList.values) {
    if (!isSavedBuild(list)) continue
    gear.add(gearKey(list))
    if (list.automatic) continue
    const key = namedKey(list)
    named.set(key, (named.get(key) ?? 0) + 1)
  }
  return [...lists].flatMap(([id, list]) => {
    if (!isSavedBuild(list)) return []
    // As with an equip, saved gear needs no Before copy.
    if (list.automatic) return gear.has(gearKey(list)) ? [] : id
    const key = namedKey(list)
    const equal = named.get(key)
    if (!equal) return id
    named.set(key, equal - 1)
    return []
  })
}

/** The Before copies beyond the last few of each Agent, by their IDs. */
function extraCopies(
  { generatedBuildList }: ZzzDatabase,
  lists: Records<GeneratedBuildList>,
  added: string[]
) {
  const extra = { stored: new Set<string>(), uploaded: new Set<string>() }
  const kept = new Map<CharacterKey, number>()
  const copies = [
    ...generatedBuildList.entries.map(
      ([id, list]) => ({ id, list, from: 'stored' }) as const
    ),
    ...added.map(
      (id) => ({ id, list: lists.get(id)!, from: 'uploaded' }) as const
    ),
  ]
    .flatMap(({ id, list, from }) =>
      isSavedBuild(list) && list.automatic
        ? { id, from, agent: list.agent, savedDate: list.savedDate }
        : []
    )
    .sort((a, b) => b.savedDate - a.savedDate)
  for (const { id, from, agent } of copies) {
    const count = kept.get(agent) ?? 0
    if (count < maxBeforeCopies) kept.set(agent, count + 1)
    else extra[from].add(id)
  }
  return extra
}

function importNotes(
  { charMeta }: ZzzDatabase,
  zood: IZenlessObjectDescription,
  { keepNotInImport, squads }: ImportResult
) {
  const rows = zood[charMeta.dataKey]
  if (!Array.isArray(rows)) return
  const beforeKeepGear = new Map<CharacterKey, boolean>()
  for (const row of rows) {
    const key =
      typeof row?.id === 'string' &&
      (allCharacterKeys as readonly string[]).includes(row.id)
        ? (row.id as CharacterKey)
        : undefined
    if (!key) continue
    if (!beforeKeepGear.has(key))
      beforeKeepGear.set(key, !!charMeta.get(key).keepGear)
    const old = charMeta.data[key]
    const fileKeepGear =
      typeof row.keepGear === 'boolean' ? row.keepGear : undefined
    if (!old || !keepNotInImport) {
      // Leave gear protection alone when the file doesn't mention it.
      const keepGear = fileKeepGear ?? old?.keepGear
      charMeta.set(key, { ...row, keepGear })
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
      const description =
        old.description ||
        (typeof row.description === 'string' ? row.description : '')
      const keepGear = old.keepGear ?? fileKeepGear
      if (description !== old.description || keepGear !== old.keepGear)
        charMeta.set(key, { description, keepGear })
    }
  }
  for (const [key, before] of beforeKeepGear) {
    const after = !!charMeta.get(key).keepGear
    if (before === after) continue
    ;(after ? squads.keepGearOn : squads.keepGearOff).push(key)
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
      manager.canReload(id) &&
      !manager.isSkipped(id) &&
      (!manager.get(id) || replaced.has(id))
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

/**
 * Without IDs, identical copies are the same, whenever they were added. Moving
 * or locking is no change.
 */
function gearStats(gear: (IDisc | IWengine) | undefined) {
  return (
    gear && {
      ...gear,
      location: undefined,
      lock: undefined,
      trash: undefined,
      addedDate: undefined,
    }
  )
}

/** The pieces of a build, wherever their IDs lead. */
function buildStats(db: ZzzDatabase, { wengineId, discIds }: BuildGear) {
  return {
    wengine: gearStats(db.wengines.storedValue(wengineId ?? '')),
    discs: Object.values(discIds).map((id) =>
      gearStats(db.discs.storedValue(id ?? ''))
    ),
  }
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
    list: (id) => db.generatedBuildList.results(id),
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
        builds: results.builds.map((build) => ({
          value: build.value,
          ...buildStats(db, build),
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
