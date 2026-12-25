import type { UploadedGear } from '../exim'

type Gear = { location: string; lock: boolean; trash?: boolean }

/**
 * An Agent wears one W-Engine, and one disc per slot. If a file gives them
 * more, only the last one stays with them. The others count as free from the
 * start, or they would trade places each time the file is uploaded.
 */
export function resolveOwners<T extends Gear>(
  rows: UploadedGear<T>[],
  slotOf: (gear: T) => string = () => ''
) {
  const taken = new Set<string>()
  for (const row of [...rows].reverse()) {
    const { location } = row.gear
    if (!location) continue
    const place = `${location}:${slotOf(row.gear)}`
    if (taken.has(place)) row.gear = { ...row.gear, location: '' }
    taken.add(place)
  }
}

type Fits = (row: UploadedGear<Gear>, copy: Gear) => boolean

/**
 * How well a copy has the lock and trash mark of a row, best first. A row
 * without a lock fits any, so it comes after the rows that name theirs.
 */
const flagRanks: Fits[] = [
  ({ gear, hasLock }, { lock, trash }) =>
    hasLock && lock === gear.lock && trash === gear.trash,
  ({ gear, hasLock }, { trash }) => !hasLock && trash === gear.trash,
  ({ gear, hasLock }, { lock }) => hasLock && lock === gear.lock,
  () => true,
]

/** Which of several identical copies suits a row, best first. */
export function copyRanks(hasOwners: boolean, keepNotInImport: boolean) {
  const isWorn: Fits = (_, { location }) => !!location
  const isSpare: Fits = (_, { location }) => !location
  const all = (first: Fits[], second: Fits[]) =>
    first.flatMap((a) =>
      second.map(
        (b): Fits =>
          (row, copy) =>
            a(row, copy) && b(row, copy)
      )
    )
  // While there are spares, no Agent loses theirs.
  if (hasOwners) return all([isSpare, isWorn], flagRanks)
  // A file without owners doesn't say which copies the Agents wear. If the
  // others can be deleted, theirs go first. If not, only their flags matter.
  const uses = [isWorn, isSpare]
  return keepNotInImport ? all(flagRanks, uses) : all(uses, flagRanks)
}

/**
 * Gives each row an identical stored copy, as long as there are any. All rows
 * get their best choice before one gets a worse one. `copies` are the unmatched
 * ones in the order of the inventory, and `keyOf` is the same for identical
 * gear, whoever wears it and whatever its lock. Without the ranks, copies would
 * swap their locks each time the same file is uploaded.
 */
export function matchIdentical<
  T extends Gear,
  Row extends UploadedGear<T>,
  Copy extends T,
>(
  rows: readonly Row[],
  copies: readonly Copy[],
  ranks: Fits[],
  keyOf: (gear: T) => string,
  take: (row: Row, copy: Copy) => void
) {
  const groups = new Map<string, { rows: Row[]; pools: Map<string, Copy[]> }>()
  for (const row of rows) {
    const key = keyOf(row.gear)
    const group = groups.get(key)
    if (group) group.rows.push(row)
    else groups.set(key, { rows: [row], pools: new Map() })
  }
  const positions = new Map<Copy, number>()
  for (const copy of copies) {
    const pools = groups.get(keyOf(copy))?.pools
    if (!pools) continue
    positions.set(copy, positions.size)
    const { location, lock, trash } = copy
    const flags = `${!location}:${lock}:${trash}`
    const pool = pools.get(flags)
    if (pool) pool.push(copy)
    else pools.set(flags, [copy])
  }

  for (const { rows, pools } of groups.values()) {
    let open = rows
    for (const fits of ranks)
      open = open.filter((row) => {
        let best: { pool: Copy[]; copy: Copy } | undefined
        for (const pool of pools.values()) {
          const copy = nextCopy(row, pool)
          if (!copy || !fits(row, copy)) continue
          const isNewer =
            !best || positions.get(copy)! > positions.get(best.copy)!
          if (!best || isNewer === takesNewest(row, copy)) best = { pool, copy }
        }
        if (!best) return true
        best.pool.splice(best.pool.indexOf(best.copy), 1)
        take(row, best.copy)
        return false
      })
  }
}

/** A row that nobody wears takes the newest spare. Otherwise the oldest copy. */
const takesNewest = ({ gear }: UploadedGear<Gear>, { location }: Gear) =>
  !gear.location && !location
/** The copies of a pool have the same flags, and are all worn or all spare. */
const nextCopy = <Copy extends Gear>(
  row: UploadedGear<Gear>,
  pool: Copy[]
): Copy | undefined =>
  pool[0] && takesNewest(row, pool[0]) ? pool[pool.length - 1] : pool[0]

/** The first candidate, or an identical one that suits the row better. */
export function preferredCopy<Copy extends Gear>(
  row: UploadedGear<Gear>,
  candidates: readonly Copy[],
  ranks: Fits[],
  isIdentical: (a: Copy, b: Copy) => boolean
): Copy | undefined {
  const copies = candidates.filter((copy) => isIdentical(copy, candidates[0]))
  for (const fits of ranks) {
    const copy = copies.find((copy) => fits(row, copy))
    if (copy) return copy
  }
  return undefined
}
