import type { Tag, TagCategory, TagValue } from './type'

/**
 * Serializable data for `TagMapKeys`. The format is not stabilized.
 * Use `compileTagMapKeys` to construct a valid object.
 */
export type RawTagMapKeys = {
  tagLen: number
  data: Record<
    TagCategory,
    {
      offset: number
      mask: number
      ids: Record<TagValue, number>
      size: number
    }
  >
}

/** Uncompiled entry for `TagMap<V>` */
export type TagMapEntry<V, T = Tag> = { tag: T; value: V }
/** Uncompiled entries for `TagMap<V>` */
export type TagMapEntries<V, T = Tag> = TagMapEntry<V, T>[]

/** Supply a previous snapshot only for append-only value sets with fixed layouts. */
export function compileTagMapKeys(
  tags: readonly (
    | { category: TagCategory; values: Set<TagValue>; bits?: number }
    | undefined
  )[],
  previous?: RawTagMapKeys
): RawTagMapKeys {
  const data: RawTagMapKeys['data'] = {}
  let byteOffset = 0,
    bitOffset = 0
  for (const tag of tags) {
    if (!tag) {
      byteOffset++
      bitOffset = 0
      continue
    }

    const { category, values } = tag
    const minimum = 32 - Math.clz32(values.size)
    const bitNeeded = tag.bits ?? minimum
    if (!Number.isInteger(bitNeeded) || bitNeeded < minimum || bitNeeded > 32)
      throw new RangeError(`Invalid bit width for tag category ${tag.category}`)
    if (bitOffset + bitNeeded > 32) {
      byteOffset++
      bitOffset = 0
    }

    const mask = (2 ** bitNeeded - 1) << bitOffset
    const old = previous?.data[category]
    if (old && (old.mask !== mask || old.offset !== byteOffset))
      throw new RangeError(`Changed layout for tag category ${category}`)
    if (old?.size === values.size) data[category] = old
    else {
      const ids: Record<string, number> = Object.create(null)
      let index = 0
      for (const value of values) ids[value] = ++index << bitOffset
      data[category] = { offset: byteOffset, mask, ids, size: values.size }
    }
    bitOffset += bitNeeded
  }
  return { tagLen: byteOffset + 1, data }
}
