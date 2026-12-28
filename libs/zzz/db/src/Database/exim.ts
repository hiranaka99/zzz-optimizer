import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type {
  ICharacter,
  IDisc,
  IWengine,
  RejectReason,
} from '@genshin-optimizer/zzz/schema'
import type { AccountDataResult } from './DataEntries/AccountDataEntry'

function newCounter<T>(): ImportResultCounter<T> {
  return {
    import: 0,
    invalid: [],
    invalidReasons: [],
    new: [],
    update: [],
    unchanged: [],
    upgraded: [],
    remove: [],
    notInImport: 0,
    beforeMerge: 0,
  }
}

export function newImportResult(
  source: string,
  keepNotInImport: boolean,
  ignoreDups: boolean
): ImportResult {
  return {
    type: 'ZZZ',
    source,
    discs: newCounter(),
    wengines: newCounter(),
    characters: newCounter(),
    squads: {
      import: 0,
      new: [],
      unchanged: [],
      replaced: [],
      kept: [],
      notInImport: 0,
      beforeMerge: 0,
      replacedNotes: [],
      keepGearOn: [],
      keepGearOff: [],
      omittedTeammates: [],
    },
    rejectedIds: { discs: new Set(), wengines: new Set() },
    discIds: new Map(),
    wengineIds: new Map(),
    keepNotInImport,
    ignoreDups,
  }
}

export type ImportResultCounter<T> = {
  import: number // total # in file
  new: T[]
  update: T[] // Use new object
  unchanged: T[] // Use new object
  upgraded: T[]
  remove: T[]
  invalid: T[]
  /** Why each row of `invalid` was rejected, in the same order. */
  invalidReasons: RejectReason[][]
  notInImport: number
  beforeMerge: number
}

/** Unknown teammates left out of a squad during import. */
export type OmittedSquadTeammates = {
  agent: CharacterKey
  /** Untrusted Agent keys from the file, in file order without duplicates. */
  teammates: string[]
}

/** Agents by what happens to their squad, settings and search results. */
export type SquadImportResult = {
  import: number // total # in file
  new: CharacterKey[]
  unchanged: CharacterKey[]
  replaced: CharacterKey[]
  /** The file has another squad, but the stored one stays. */
  kept: CharacterKey[]
  notInImport: number
  beforeMerge: number
  /** Agents whose note the file replaces, with or without a squad. */
  replacedNotes: CharacterKey[]
  /** Agents whose gear the import starts keeping. */
  keepGearOn: CharacterKey[]
  /** Agents whose gear the import stops keeping. */
  keepGearOff: CharacterKey[]
  /** Squads imported without teammates this version doesn't know. */
  omittedTeammates: OmittedSquadTeammates[]
}

/** A valid disc or W-Engine from a file. */
export type UploadedGear<Gear> = {
  gear: Gear
  /** Without a lock value in the file, `gear` is unlocked. */
  hasLock: boolean
  /** Without a trash value in the file, `gear` is not marked as trash. */
  hasTrash: boolean
  fileId: string
  /** The same ID, if it can match or become a stored one. */
  id: string | undefined
}

/**
 * A valid row of a file. Other tools number their gear on their own, so their
 * IDs match nothing.
 */
export function uploadedGear<StorageValue>(
  manager: { canReload(id: string): boolean },
  row: { id?: unknown; lock?: unknown; trash?: unknown },
  gear: StorageValue,
  native: boolean
): UploadedGear<StorageValue> {
  const fileId = String(row.id ?? '')
  return {
    gear,
    hasLock: typeof row.lock === 'boolean',
    hasTrash: typeof row.trash === 'boolean',
    fileId,
    id: native && manager.canReload(fileId) ? fileId : undefined,
  }
}

/** The known rows of an upload. The others are added to `result`. */
export function takeKnownRows<T>(
  rows: unknown,
  rejectReasons: (row: unknown) => RejectReason[],
  result: Pick<ImportResultCounter<T>, 'invalid' | 'invalidReasons'>
): T[] {
  if (!Array.isArray(rows)) return []
  return rows.filter((row) => {
    const reasons = rejectReasons(row)
    if (!reasons.length) return true
    result.invalid.push(row)
    result.invalidReasons.push(reasons)
    return false
  })
}

/** Whether a row says who wears it, even if this app doesn't know the Agent. */
export function namesOwner(row: { location?: unknown }) {
  return typeof row.location === 'string' && !!row.location
}

export type ImportResult = {
  type: 'ZZZ'
  source: string
  discs: ImportResultCounter<IDisc>
  wengines: ImportResultCounter<IWengine>
  characters: ImportResultCounter<ICharacter>
  squads: SquadImportResult
  /** Unset if the file has none that this version can read. */
  accountData?: AccountDataResult
  /**
   * IDs that rejected gear has in the file. Results and saved builds in the
   * file mean that gear, never other gear with the same ID.
   */
  rejectedIds: Record<'discs' | 'wengines', Set<unknown>>
  /** The stored ID of each disc in the file, by its ID in the file. */
  discIds: Map<string, string>
  /** The stored ID of each W-Engine in the file, by its ID in the file. */
  wengineIds: Map<string, string>
  keepNotInImport: boolean
  ignoreDups: boolean
}
