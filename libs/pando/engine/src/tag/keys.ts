import { isDebug } from '../util'
import type { RawTagMapKeys } from './compilation'
import type { Tag } from './type'

export type TagId = Int32Array

const snapshots = new WeakMap<RawTagMapKeys, TagMapKeys>()
/** Mapping from `Tag` to a faster internal representation `TagId`. */
export class TagMapKeys {
  data: RawTagMapKeys['data']
  tagLen: RawTagMapKeys['tagLen']
  readonly scratch: TagId
  private readonly overrideScratch: Int32Array
  private readonly overrides = new WeakMap<Tag, Int32Array>()

  /** Published snapshots are immutable. Scratch is only used synchronously. */
  static forSnapshot(compiled: RawTagMapKeys) {
    if (compiled instanceof TagMapKeys) return compiled
    let keys = snapshots.get(compiled)
    if (!keys) snapshots.set(compiled, (keys = new TagMapKeys(compiled)))
    return keys
  }

  constructor(compiled: RawTagMapKeys) {
    this.data = compiled.data
    this.tagLen = compiled.tagLen
    this.scratch = new Int32Array(this.tagLen)
    this.overrideScratch = new Int32Array(2 * this.tagLen)
  }

  get(tag: Tag): TagId {
    return this.encode(tag)
  }

  getMask(tag: Tag) {
    const mask = new Int32Array(this.tagLen)
    return { id: this.encode(tag, mask), mask }
  }

  private encode(tag: Tag, mask?: TagId) {
    const id = new Int32Array(this.tagLen)
    for (const category in tag) {
      if (!Object.hasOwn(tag, category)) continue
      const value = tag[category]
      if (value == null) continue
      const entry = this.data[category]!
      const word = entry.ids[value]
      if (isDebug() && word === undefined)
        throw `NonExistent tag ${category}:${value} in ${mask ? 'getMask' : 'get'}(${JSON.stringify(tag)})`
      id[entry.offset] |= word ?? 0
      if (mask) mask[entry.offset] |= entry.mask
    }
    return id
  }

  /** Only frozen tags are stable across reads. Debug mode validates each read. */
  private packOverride(tag: Tag) {
    const debug = isDebug()
    if (!debug) {
      const cached = this.overrides.get(tag)
      if (cached) return cached
    }
    const cache = !debug && Object.isFrozen(tag)
    const packed = cache
      ? new Int32Array(2 * this.tagLen)
      : this.overrideScratch
    if (!cache) for (let i = 0; i < packed.length; i++) packed[i] = 0
    // The first half clears every specified category, including nulls.
    // The second half holds the replacement bits.
    for (const category in tag) {
      if (!Object.hasOwn(tag, category)) continue
      const { offset, mask, ids } = this.data[category]!
      packed[offset] |= mask
      const value = tag[category]
      if (value === null) continue
      const word = value === undefined ? undefined : ids[value]
      if (debug && word === undefined)
        throw `NonExistent tag ${category}:${value} in combine(${JSON.stringify(tag)})`
      packed[offset + this.tagLen] |= word ?? 0
    }
    if (cache) this.overrides.set(tag, packed)
    return packed
  }

  /** A changed ID stays in scratch until the next combination. */
  combineIntoScratch(id: TagId, extra: Tag) {
    const packed = this.packOverride(extra)
    let changed = false
    for (let i = 0; i < this.tagLen; i++) {
      const word = (id[i] & ~packed[i]) | packed[i + this.tagLen]
      this.scratch[i] = word
      if (word !== id[i]) changed = true
    }
    return changed
  }
}
