import type { RawTagMapKeys, TagMapEntries } from './compilation'
import { TagMapKeys } from './keys'
import { TagMapSubsetValues } from './subset'
import type { Tag } from './type'

export * from './compilation'
export * from './dedup'
export * from './keys'
export * from './subset'
export * from './type'

/** `TagMap` specialized in finding entries with matching tags, ignoring extraneous tag categories in the entry tags. */
export class TagMapSubset<V> {
  keys: TagMapKeys
  values: TagMapSubsetValues<V>

  constructor(keys: RawTagMapKeys, values: TagMapEntries<V>) {
    this.keys = TagMapKeys.forSnapshot(keys)
    this.values = new TagMapSubsetValues(this.keys, values)
  }

  subset(tag: Tag): V[] {
    return this.values.subset(this.keys.get(tag))
  }
}
