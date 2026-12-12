import type { TagId, TagMapKeys } from './keys'
import type { Tag } from './type'

export type DedupTag<V = never> = Leaf<V>
/**
 * A group of deduplicated tags. `DedupTag`s of the same `Tag`
 * are guaranteed to be the same reference.
 */
export class DedupTags<V = never> {
  root = new Internal<V>(undefined!)
  keys: TagMapKeys

  constructor(keys: TagMapKeys) {
    this.keys = keys
  }

  /** Object associated with `tag` */
  at(tag: Tag): Leaf<V> {
    const id = this.keys.get(tag)
    let cur = this.root
    for (const word of id) cur = cur.child(word)
    if (!cur.leaf) cur.leaf = new Leaf(tag, id, this.keys, cur)
    return cur.leaf
  }
}

class Internal<V> {
  parent: Internal<V>
  children = new Map<number, Internal<V>>()
  leaf?: Leaf<V>

  constructor(parent: Internal<V>) {
    this.parent = parent
  }

  child(id: number): Internal<V> {
    let result = this.children.get(id)
    if (result) return result

    result = new Internal(this)
    this.children.set(id, result)
    return result
  }
}

class Leaf<V> {
  tag: Tag
  id: TagId
  val?: V

  keys: TagMapKeys
  internal: Internal<V>

  constructor(tag: Tag, id: TagId, keys: TagMapKeys, internal: Internal<V>) {
    this.tag = {}
    for (const key in tag)
      if (Object.hasOwn(tag, key) && tag[key] != null) this.tag[key] = tag[key]
    this.id = id
    this.keys = keys
    this.internal = internal
  }

  /** Object associated with tag `{ ...this.tag, tag }` */
  with(tag: Tag): Leaf<V> {
    const { keys } = this
    const { id, firstReplacedByte: first } = keys.combine(this.id, tag)
    let cur = this.internal
    for (let i = first; i < keys.tagLen; i++) cur = cur.parent
    for (let i = first; i < keys.tagLen; i++) cur = cur.child(id[i])
    if (!cur.leaf) cur.leaf = new Leaf({ ...this.tag, ...tag }, id, keys, cur)
    return cur.leaf
  }
}
