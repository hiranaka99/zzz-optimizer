import type { RawTagMapValues, TagMapEntries, TagMapEntry } from './compilation'
import type { TagId } from './keys'
import { entryRef } from './symb'

type EntryOrder<V> = (a: TagMapEntry<V>, b: TagMapEntry<V>) => number

/** Immutable subset index. An optional base uses the same compiled keys. */
export class TagMapSubsetValues<V> {
  readonly #root: Internal<V>

  constructor(
    tagLen: number,
    compiled: RawTagMapValues<V>,
    base?: TagMapSubsetValues<V>,
    // Lazy catalogs can arrive out of order. Team overlays simply append.
    order?: EntryOrder<V>
  ) {
    this.#root = new Internal(
      tagLen,
      compiled,
      base ? base.#root : undefined,
      order
    )
  }

  /** All matching values, ignoring categories absent from the entry tag. */
  subset(id: TagId): V[] {
    const result: V[] = []
    this.#root.collect(id, 0, result)
    return result
  }

  /** All matching entries, in the same order as mergeTagMapValues. */
  entries(id: TagId): TagMapEntries<V> {
    const result: TagMapEntries<V> = []
    this.#root.collect(id, 0, undefined, result)
    return result
  }
}

/** Only IDs in the overlay need new paths. Unchanged IDs fall back to the base. */
class Branch<V> {
  readonly children = new Map<number, Internal<V>>()
  private readonly depth: number

  constructor(
    readonly mask: number,
    private readonly base: Branch<V> | undefined,
    catalog: boolean
  ) {
    // Bound fallback work on long-lived catalogs. Never copy a large branch
    // for the short-lived team overlay layered on top of a catalog.
    if (catalog && base && base.depth >= 8) {
      for (let layer: Branch<V> | undefined = base; layer; layer = layer.base)
        for (const [id, child] of layer.children)
          if (!this.children.has(id)) this.children.set(id, child)
      this.base = undefined
    }
    this.depth = (this.base?.depth ?? 0) + 1
  }

  get(id: number): Internal<V> | undefined {
    return this.children.get(id) ?? this.base?.get(id)
  }
}

class Internal<V> {
  readonly branches?: Branch<V>[]
  readonly entries?: TagMapEntries<V>
  readonly baseLeaf: Internal<V> | undefined

  constructor(
    remLen: number,
    vals: RawTagMapValues<V>,
    base?: Internal<V>,
    order?: EntryOrder<V>
  ) {
    if (!remLen) {
      if (base && order) {
        const entries: TagMapEntries<V> = []
        base.appendEntries(entries)
        this.entries = entries.concat(vals[entryRef]!).sort(order)
      } else {
        this.entries = vals[entryRef]!
        this.baseLeaf = base
      }
      return
    }

    // Object enumeration preserves the merged trie's mask order (including
    // signed masks). Share whole branches unless compacting a deep overlay.
    const branches: Record<number, Branch<V>> = {}
    if (base?.branches)
      for (const branch of base.branches) branches[branch.mask] = branch
    for (const mask in vals) {
      const parent = branches[+mask]
      const branch = new Branch(+mask, parent, !!order)
      const ids = vals[mask]!
      for (const id in ids)
        branch.children.set(
          +id,
          new Internal(remLen - 1, ids[id]!, parent?.get(+id), order)
        )
      branches[+mask] = branch
    }
    this.branches = Object.values(branches)
  }

  private appendEntries(entries: TagMapEntries<V>) {
    this.baseLeaf?.appendEntries(entries)
    entries.push(...this.entries!)
  }

  collect(id: TagId, index: number, values?: V[], entries?: TagMapEntries<V>) {
    if (this.branches) {
      for (const branch of this.branches) {
        const child = branch.get(id[index] & branch.mask)
        if (child) child.collect(id, index + 1, values, entries)
      }
    } else {
      this.baseLeaf?.collect(id, index, values, entries)
      for (const entry of this.entries!) {
        if (values) values.push(entry.value)
        else entries!.push(entry)
      }
    }
  }
}
