import type { TagId, TagMapKeys } from './keys'
import type { Tag } from './type'

export type DedupTag<V = never> = Leaf<V>
/**
 * A group of deduplicated tags. `DedupTag`s of the same `Tag`
 * are guaranteed to be the same reference.
 */
export class DedupTags<V = never> {
  private readonly buckets = new Map<number, Leaf<V>>()

  constructor(readonly keys: TagMapKeys) {}

  /** Object associated with `tag` */
  at(tag: Tag): Leaf<V> {
    return this.lookup(this.keys.get(tag), tag)
  }

  overrideTag(base: Leaf<V>, tag: Tag): Leaf<V> {
    const { keys } = this
    if (keys.combineIntoScratch(base.id, tag) === keys.tagLen) return base
    return this.lookup(keys.scratch, tag, base)
  }

  private lookup(id: TagId, tag: Tag, base?: Leaf<V>): Leaf<V> {
    // Hash the packed words without allocating a composite key. Always check
    // the full ID, including on collisions, before reusing a cached result.
    let hash = 0
    for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id[i], 16777619)
    const head = this.buckets.get(hash)
    for (let leaf = head; leaf; leaf = leaf.next) {
      let i = 0
      while (i < id.length && leaf.id[i] === id[i]) i++
      if (i === id.length) return leaf
    }
    const leaf = new Leaf(this, base ? id.slice() : id, tag, head, base?.tag)
    this.buckets.set(hash, leaf)
    return leaf
  }
}

class Leaf<V> {
  tag: Tag
  val?: V

  get keys() {
    return this.owner.keys
  }

  constructor(
    private readonly owner: DedupTags<V>,
    readonly id: TagId,
    tag: Tag,
    readonly next?: Leaf<V>,
    base?: Tag
  ) {
    this.tag = {}
    if (base)
      for (const key in base) {
        const value = Object.hasOwn(tag, key) ? tag[key] : base[key]
        if (value != null) this.tag[key] = value
      }
    for (const key in tag)
      if (
        Object.hasOwn(tag, key) &&
        tag[key] != null &&
        (!base || !Object.hasOwn(base, key))
      )
        this.tag[key] = tag[key]
  }

  /** Object associated with tag `{ ...this.tag, tag }` */
  with(tag: Tag): Leaf<V> {
    return this.owner.overrideTag(this, tag)
  }
}
