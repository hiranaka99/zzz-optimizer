import type { RawTagMapValues, TagMapEntries, TagMapEntry } from './compilation'
import type { TagId, TagMapKeys } from './keys'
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

  /** Build the overlay directly, copying only the paths touched by entries. */
  static fromEntries<V>(
    keys: TagMapKeys,
    entries: TagMapEntries<V>,
    base?: TagMapSubsetValues<V>,
    order?: EntryOrder<V>
  ) {
    const index = new TagMapSubsetValues<V>(keys.tagLen, {}, base)
    const mergedLeaves: TagMapEntries<V>[] = []
    for (const entry of entries) {
      const { id, mask } = keys.getMask(entry.tag)
      let node = index.#root
      let parent = base ? base.#root : undefined
      for (let i = 0; i < id.length; i++) {
        const inherited = parent?.branch(mask[i]!)
        const branch = node.writableBranch(mask[i]!, inherited, !!order)
        const word = id[i]!
        parent = inherited?.get(word)
        let child = branch.get(word)
        if (!child || child === parent) {
          child = new Internal(id.length - i - 1, undefined, parent, order)
          branch.set(word, child)
          if (order && parent && child.entries) mergedLeaves.push(child.entries)
        }
        node = child
      }
      node.entries!.push(entry)
    }
    if (order) for (const leaf of mergedLeaves) leaf.sort(order)
    return index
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
  private readonly children?: Map<number, Internal<V>>
  wildcard: Internal<V> | undefined
  private readonly depth: number

  constructor(
    readonly mask: number,
    private readonly base: Branch<V> | undefined,
    catalog: boolean
  ) {
    if (!mask) {
      this.wildcard = base?.wildcard
      this.base = undefined
      this.depth = 1
      return
    }
    this.children = new Map()
    // Bound fallback work on long-lived catalogs. Never copy a large branch
    // for the short-lived team overlay layered on top of a catalog.
    if (catalog && base && base.depth >= 8) {
      for (let layer: Branch<V> | undefined = base; layer; layer = layer.base)
        for (const [id, child] of layer.children!)
          if (!this.children.has(id)) this.children.set(id, child)
      this.base = undefined
    }
    this.depth = (this.base?.depth ?? 0) + 1
  }

  get(id: number): Internal<V> | undefined {
    return this.mask
      ? (this.children!.get(id) ?? this.base?.get(id))
      : this.wildcard
  }

  set(id: number, child: Internal<V>) {
    if (this.mask) this.children!.set(id, child)
    else this.wildcard = child
  }
}

class Internal<V> {
  readonly branches?: Branch<V>[]
  readonly entries?: TagMapEntries<V>
  readonly baseLeaf: Internal<V> | undefined

  constructor(
    remLen: number,
    vals: RawTagMapValues<V> | undefined,
    base?: Internal<V>,
    order?: EntryOrder<V>
  ) {
    if (!remLen) {
      if (base && order) {
        const entries: TagMapEntries<V> = []
        base.appendEntries(entries)
        this.entries = vals
          ? entries.concat(vals[entryRef]!).sort(order)
          : entries
      } else {
        this.entries = vals?.[entryRef] ?? []
        this.baseLeaf = base
      }
      return
    }

    if (!vals) {
      this.branches = base?.branches?.slice() ?? []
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
        branch.set(
          +id,
          new Internal(remLen - 1, ids[id]!, parent?.get(+id), order)
        )
      branches[+mask] = branch
    }
    this.branches = Object.values(branches)
  }

  branch(mask: number) {
    for (const branch of this.branches!) if (branch.mask === mask) return branch
    return undefined
  }

  writableBranch(mask: number, base: Branch<V> | undefined, catalog: boolean) {
    const branches = this.branches!
    // Like Object.keys on the compiled map, unsigned array indices precede
    // negative masks, which retain insertion order.
    let i = 0
    while (i < branches.length) {
      const branch = branches[i]!
      if (branch.mask === mask) {
        if (branch !== base) return branch
        return (branches[i] = new Branch(mask, branch, catalog))
      }
      if (mask >= 0 && (branch.mask < 0 || branch.mask > mask)) break
      i++
    }
    const branch = new Branch<V>(mask, undefined, catalog)
    branches.splice(i, 0, branch)
    return branch
  }

  private appendEntries(entries: TagMapEntries<V>) {
    this.baseLeaf?.appendEntries(entries)
    entries.push(...this.entries!)
  }

  collect(id: TagId, index: number, values?: V[], entries?: TagMapEntries<V>) {
    if (this.branches) {
      for (const branch of this.branches) {
        const child =
          branch.mask === 0
            ? branch.wildcard
            : branch.get(id[index] & branch.mask)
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
