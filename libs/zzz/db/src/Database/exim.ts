import type {
  ICharacter,
  IDisc,
  IWengine,
  RejectReason,
} from '@genshin-optimizer/zzz/zood'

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
    // TODO: count the rest, too
    wengines: { invalid: [], invalidReasons: [] },
    characters: newCounter(),
    rejectedIds: { discs: new Set(), wengines: new Set() },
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

/** The known rows of an upload. The others are added to `result`. */
export function takeKnownRows<T>(
  rows: unknown,
  unknownValues: (row: unknown) => RejectReason[],
  result: Pick<ImportResultCounter<T>, 'invalid' | 'invalidReasons'>
): T[] {
  if (!Array.isArray(rows)) return []
  return rows.filter((row) => {
    const reasons = unknownValues(row)
    if (!reasons.length) return true
    result.invalid.push(row)
    result.invalidReasons.push(reasons)
    return false
  })
}

export type ImportResult = {
  type: 'ZZZ'
  source: string
  discs: ImportResultCounter<IDisc>
  // TODO: count the rest, too
  wengines: Pick<ImportResultCounter<IWengine>, 'invalid' | 'invalidReasons'>
  characters: ImportResultCounter<ICharacter>
  /**
   * IDs that rejected gear has in the file. Saved results in the file mean
   * that gear, never other gear with the same ID.
   */
  rejectedIds: Record<'discs' | 'wengines', Set<unknown>>
  keepNotInImport: boolean
  ignoreDups: boolean
}
