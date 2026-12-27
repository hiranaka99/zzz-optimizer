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
 * without a flag fits any, so it comes after the rows that name theirs.
 */
const flagRanks: Fits[] = [
  ({ gear, hasLock, hasTrash }, { lock, trash }) =>
    hasLock && hasTrash && lock === gear.lock && trash === gear.trash,
  ({ gear, hasLock, hasTrash }, { lock }) =>
    hasLock && !hasTrash && lock === gear.lock,
  ({ gear, hasLock, hasTrash }, { trash }) =>
    !hasLock && hasTrash && trash === gear.trash,
  ({ gear, hasLock }, { lock }) => hasLock && lock === gear.lock,
  ({ gear, hasTrash }, { trash }) => hasTrash && trash === gear.trash,
  ({ hasLock, hasTrash }) => !hasLock && !hasTrash,
  ({ hasLock, hasTrash }) => !hasLock || !hasTrash,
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
  /** Copies that are the same for every row, and the rows that take them. */
  type Pool = { copies: Copy[]; rows: Row[] }
  const groups = new Map<string, { rows: Row[]; pools: Map<string, Pool> }>()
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
    if (pool) pool.copies.push(copy)
    else pools.set(flags, { copies: [copy], rows: [] })
  }

  const rankOf = (row: Row, copy: Copy) =>
    ranks.findIndex((fits) => fits(row, copy))
  for (const { rows, pools } of groups.values()) {
    let open = rows
    for (const fits of ranks)
      open = open.filter((row) => {
        // The newest copy goes first.
        let best: { pool: Pool; position: number } | undefined
        for (const pool of pools.values()) {
          const copy = pool.copies[pool.copies.length - pool.rows.length - 1]
          if (!copy || !fits(row, copy)) continue
          const position = positions.get(copy)!
          if (!best || position > best.position) best = { pool, position }
        }
        best?.pool.rows.push(row)
        return !best
      })
    // File IDs can link saved builds to these copies. Break ties in inventory
    // order even across pools, e.g. when a scanner omits the lock.
    const position = new Map<Row, number>(rows.map((row, i) => [row, i]))
    const pairs = [...pools.values()]
      .flatMap(({ copies, rows }) => {
        rows.sort((a, b) => position.get(a)! - position.get(b)!)
        const taken = copies.slice(copies.length - rows.length)
        return rows.map((row, i) => ({ row, copy: taken[i] }))
      })
      .sort((a, b) => position.get(a.row)! - position.get(b.row)!)
    if (pools.size > 1)
      pairs.forEach((b, i) => {
        for (let j = 0; j < i; j++) {
          const a = pairs[j]
          if (positions.get(a.copy)! < positions.get(b.copy)!) continue
          const first = rankOf(a.row, a.copy)
          const second = rankOf(b.row, b.copy)
          const swappedFirst = rankOf(a.row, b.copy)
          const swappedSecond = rankOf(b.row, a.copy)
          if (
            (first === swappedFirst && second === swappedSecond) ||
            (first === swappedSecond && second === swappedFirst)
          )
            [a.copy, b.copy] = [b.copy, a.copy]
        }
      })
    for (const { row, copy } of pairs) take(row, copy)
  }
}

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
