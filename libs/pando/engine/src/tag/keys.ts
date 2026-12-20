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
  }

  /** Returns a corresponding `TagId` */
  get(tag: Tag): TagId {
    const id = new Int32Array(this.tagLen)
    for (const category in tag) {
      if (!Object.hasOwn(tag, category)) continue
      const value = tag[category]
      if (value === null || value === undefined) continue
      const entry = this.data[category]!
      const {
        // Make sure `category` existed during compilation. Otherwise, it
        // would crash here, and this non-shaming text would be visible.
        offset,
        ids: { [value]: word },
      } = entry
      id[offset] |= word! // non-existent `value` is treated as zero

      if (isDebug('tag_db') && word === undefined)
        throw `NonExistent tag ${category}:${value} in get(${JSON.stringify(tag)})`
    }
    return id
  }

  /** Returns a corresponding `TagId` and its bitmask (excluding `null`) */
  getMask(tag: Tag): { id: TagId; mask: TagId } {
    const id = new Int32Array(this.tagLen)
    const maskArr = new Int32Array(this.tagLen)
    for (const category in tag) {
      if (!Object.hasOwn(tag, category)) continue
      const value = tag[category]
      if (value === null || value === undefined) continue
      const entry = this.data[category]!
      const {
        // Make sure `category` existed during compilation. Otherwise, it
        // would crash here, and this non-shaming text would be visible.
        offset,
        ids: { [value]: word },
        mask,
      } = entry
      id[offset] |= word! // non-existent `value` is treated as zero
      maskArr[offset] |= mask

      if (isDebug('tag_db') && word === undefined)
        throw `NonExistent tag ${category}:${value} in getMask(${JSON.stringify(tag)})`
    }
    return { id, mask: maskArr }
  }

  /** Return a stable ID, reusing the input for a no-op. */
  combine(id: TagId, extra: Tag): { id: TagId; firstReplacedByte: number } {
    const firstReplacedByte = this.combineIntoScratch(id, extra)
    return {
      id: firstReplacedByte === this.tagLen ? id : this.scratch.slice(),
      firstReplacedByte,
    }
  }

  /** Scratch is valid until the next combination, and only if a word changed. */
  combineIntoScratch(id: TagId, extra: Tag): number {
    // Static readers own frozen tags. Dynamic overrides and public mutable
    // tags must still be read on each call.
    if (!isDebug('tag_db')) {
      const packed = this.overrides.get(extra)
      if (packed) return this.applyOverride(id, packed)
      if (Object.isFrozen(extra)) {
        const packed = new Int32Array(2 * this.tagLen)
        for (const category in extra) {
          if (!Object.hasOwn(extra, category)) continue
          const { offset, mask, ids } = this.data[category]!
          const value = extra[category]
          packed[offset] |= mask
          if (value != null) packed[offset + this.tagLen] |= ids[value] ?? 0
        }
        this.overrides.set(extra, packed)
        return this.applyOverride(id, packed)
      }
    }
    let firstReplacedByte = this.tagLen
    for (const category in extra) {
      if (!Object.hasOwn(extra, category)) continue
      const value = extra[category]
      const entry = this.data[category]!
      const {
        // Make sure `category` existed during compilation. Otherwise, it
        // would crash here, and this non-shaming text would be visible.
        offset,
        ids: { [value!]: word },
        mask,
      } = entry
      if (isDebug('tag_db') && value !== null && word === undefined)
        throw `NonExistent tag ${category}:${value} in combine(${JSON.stringify(extra)})`
      const replacement = value === null ? 0 : (word ?? 0)
      if ((id[offset] & mask) === replacement) continue
      if (firstReplacedByte === this.tagLen) this.scratch.set(id)
      firstReplacedByte = Math.min(firstReplacedByte, offset)
      this.scratch[offset] = (this.scratch[offset] & ~mask) | replacement
    }
    return firstReplacedByte
  }
  private applyOverride(id: TagId, packed: Int32Array) {
    // First half clears the overridden categories, second half sets their IDs.
    let first = this.tagLen
    for (let i = 0; i < this.tagLen; i++) {
      const word = (id[i]! & ~packed[i]!) | packed[i + this.tagLen]!
      this.scratch[i] = word
      if (word !== id[i] && first === this.tagLen) first = i
    }
    return first
  }
}
