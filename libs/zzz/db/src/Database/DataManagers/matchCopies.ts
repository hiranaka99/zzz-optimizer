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

/**
 * How well a stored copy has the lock and trash mark of a row, best first.
 * A row without a lock fits any, so it waits for the rows that name theirs.
 * Otherwise identical copies would swap theirs each time a file is uploaded.
 */
const flagMatches: ((row: UploadedGear<Gear>, copy: Gear) => boolean)[] = [
  ({ gear, hasLock }, { lock, trash }) =>
    hasLock && lock === gear.lock && trash === gear.trash,
  ({ gear, hasLock }, { trash }) => !hasLock && trash === gear.trash,
  ({ gear, hasLock }, { lock }) => hasLock && lock === gear.lock,
  () => true,
]

/**
 * Gives each row an identical stored copy, as long as there are any. All rows
 * get their best choice before one gets a worse one. `copies` are the unmatched
 * ones in the order of the inventory, and `keyOf` is the same for identical
 * gear, whoever wears it and whatever its lock.
 */
export function matchIdentical<
  T extends Gear,
  Row extends UploadedGear<T>,
  Copy extends T,
>(
  rows: readonly Row[],
  copies: readonly Copy[],
  hasOwners: boolean,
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

  // Spare copies go first, so that no other Agent loses theirs. But a file
  // without owners says nothing about who wears a copy. There the Agents'
  // copies go first, so that they are never the ones missing from the file.
  const uses = hasOwners ? [false, true] : [true, false]
  for (const { rows, pools } of groups.values()) {
    let open = rows
    for (const worn of uses)
      for (const fits of flagMatches)
        open = open.filter((row) => {
          // The newest spare copy, but the oldest one for or from an Agent.
          const newest = !worn && !row.gear.location
          let best: { pool: Copy[]; position: number } | undefined
          for (const pool of pools.values()) {
            const copy = newest ? pool[pool.length - 1] : pool[0]
            if (!copy || !copy.location === worn || !fits(row, copy)) continue
            const position = positions.get(copy)!
            if (!best || position > best.position === newest)
              best = { pool, position }
          }
          const copy = newest ? best?.pool.pop() : best?.pool.shift()
          if (copy) take(row, copy)
          return !copy
        })
  }
}

/**
 * The first candidate, or an identical one that has the lock and trash mark of
 * the row. In a file without owners, the first one that an Agent wears.
 */
export function preferredCopy<Copy extends Gear>(
  row: UploadedGear<Gear>,
  hasOwners: boolean,
  candidates: readonly Copy[],
  isIdentical: (a: Copy, b: Copy) => boolean
): Copy | undefined {
  const worn = hasOwners
    ? undefined
    : candidates.find(({ location }) => location)
  const first = worn ?? candidates[0]
  const copies = candidates.filter(
    (copy) => sameUse(copy, first) && isIdentical(copy, first)
  )
  for (const fits of flagMatches) {
    const copy = copies.find((copy) => fits(row, copy))
    if (copy) return copy
  }
  return undefined
}

/** Whether both are worn, or both are free. */
const sameUse = (a: Gear, b: Gear) => !a.location === !b.location
