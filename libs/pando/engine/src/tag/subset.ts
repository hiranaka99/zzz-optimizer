import type { RawTagMapValues, TagMapEntries } from './compilation'
import type { TagId } from './keys'
import { entryRef } from './symb'

/** Immutable subset index. An optional base uses the same compiled keys. */
export class TagMapSubsetValues<V> {
  readonly #root: Internal<V>

  constructor(
    tagLen: number,
    compiled: RawTagMapValues<V>,
    base?: TagMapSubsetValues<V>
  ) {
    this.#root = new Internal(tagLen, compiled, base ? base.#root : undefined)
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

  constructor(
    readonly mask: number,
    private readonly base?: Branch<V>
  ) {}

  get(id: number): Internal<V> | undefined {
    return this.children.get(id) ?? this.base?.get(id)
  }
}

class Internal<V> {
  readonly branches?: Branch<V>[]
  readonly entries?: TagMapEntries<V>
  readonly baseLeaf: Internal<V> | undefined

  constructor(remLen: number, vals: RawTagMapValues<V>, base?: Internal<V>) {
    if (!remLen) {
      this.entries = vals[entryRef]!
      this.baseLeaf = base
      return
    }

    // Object enumeration preserves the merged trie's mask order (including
    // signed masks). Share whole branches and never enumerate the base ID maps.
    const branches: Record<number, Branch<V>> = {}
    if (base?.branches)
      for (const branch of base.branches) branches[branch.mask] = branch
    for (const mask in vals) {
      const parent = branches[+mask]
      const branch = new Branch(+mask, parent)
      const ids = vals[mask]!
      for (const id in ids)
        branch.children.set(
          +id,
          new Internal(remLen - 1, ids[id]!, parent?.get(+id))
        )
      branches[+mask] = branch
    }
    this.branches = Object.values(branches)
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
