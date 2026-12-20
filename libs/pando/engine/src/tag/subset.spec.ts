import {
  mergeTagMapValues,
  TagMapKeys,
  TagMapSubset,
  TagMapSubsetValues,
} from './'
import type {
  RawTagMapKeys,
  RawTagMapValues,
  TagMapEntries,
} from './compilation'
import { compileTagMapKeys, compileTagMapValues } from './compilation'

function tagList(category: string, n: number) {
  return { category, values: new Set([...Array(n)].map((_, i) => `val${i}`)) }
}

describe('TagMapValues', () => {
  it('inserts ordered sheets and team entries like a merged compiled map', () => {
    const keys = new TagMapKeys(
      compileTagMapKeys([
        { ...tagList('sheet', 2), bits: 31 },
        tagList('flag', 1),
        undefined,
        tagList('member', 2),
      ])
    )
    const early = [
      { tag: { flag: 'val0' }, value: 1 },
      { tag: {}, value: 2 },
      { tag: { sheet: 'val1', member: 'val0' }, value: 3 },
    ]
    const late = [
      { tag: {}, value: 4 },
      { tag: { sheet: 'val0' }, value: 5 },
    ]
    const team = [
      { tag: {}, value: 6 },
      { tag: { flag: 'val0' }, value: 7 },
    ]
    const first = TagMapSubsetValues.fromEntries(keys, late)
    const catalog = TagMapSubsetValues.fromEntries(
      keys,
      early,
      first,
      (a, b) => a.value - b.value
    )
    const direct = TagMapSubsetValues.fromEntries(keys, team, catalog)
    const merged = new TagMapSubsetValues(
      keys.tagLen,
      mergeTagMapValues(
        [early, late, team].map((entries) => compileTagMapValues(keys, entries))
      )
    )
    for (const sheet of [null, 'val0', 'val1'])
      for (const member of [null, 'val0', 'val1']) {
        const id = keys.get({ sheet, member, flag: 'val0' })
        expect(direct.entries(id)).toEqual(merged.entries(id))
        expect(direct.subset(id)).toEqual(merged.subset(id))
      }
    expect(first.subset(keys.get({}))).toEqual([4])
    expect(catalog.subset(keys.get({}))).toEqual([2, 4])
  })
  it('ordered overlays keep duplicate entries in catalog order across many loads', () => {
    const keys = new TagMapKeys(compileTagMapKeys([tagList('sheet', 20)]))
    const first = new TagMapSubsetValues<number>(
      keys.tagLen,
      compileTagMapValues(keys, [{ tag: {}, value: 20 }])
    )
    let catalog = first
    for (let i = 19; i >= 0; i--) {
      catalog = new TagMapSubsetValues(
        keys.tagLen,
        compileTagMapValues(keys, [
          { tag: {}, value: i },
          { tag: { sheet: `val${i}` }, value: i },
        ]),
        catalog,
        (a, b) => a.value - b.value
      )
    }
    const all = Array.from({ length: 21 }, (_, i) => i)
    for (let i = 0; i < 20; i++) {
      const id = keys.get({ sheet: `val${i}` })
      expect(catalog.subset(id)).toEqual([...all, i])
      expect(first.subset(id)).toEqual([20])
    }
  })
  it('layers preserve merged order across masks, duplicate tags and multiple words', () => {
    const keys = new TagMapKeys(
      compileTagMapKeys([
        tagList('a', 2),
        tagList('b', 2),
        undefined,
        tagList('c', 2),
      ])
    )
    const base = compileTagMapValues(keys, [
      { tag: { a: 'val0', c: 'val0' }, value: 1 },
      { tag: { b: 'val0' }, value: 2 },
      { tag: { b: 'val1' }, value: 3 },
    ])
    const extra = compileTagMapValues(keys, [
      { tag: { a: 'val0' }, value: 4 },
      { tag: { a: 'val0', c: 'val0' }, value: 5 },
      { tag: {}, value: 6 },
    ])
    const shared = new TagMapSubsetValues(keys.tagLen, base)
    const layered = new TagMapSubsetValues(keys.tagLen, extra, shared)
    const merged = new TagMapSubsetValues(
      keys.tagLen,
      mergeTagMapValues([base, extra])
    )
    for (const a of [null, 'val0', 'val1'])
      for (const b of [null, 'val0', 'val1'])
        for (const c of [null, 'val0', 'val1']) {
          const id = keys.get({ a, b, c })
          expect(layered.entries(id)).toEqual(merged.entries(id))
          expect(layered.subset(id)).toEqual(merged.subset(id))
        }
    const id = keys.get({ a: 'val0', b: 'val0', c: 'val0' })
    expect(layered.subset(id)).toEqual([6, 4, 1, 5, 2])
    expect(shared.subset(id)).toEqual([1, 2])
  })
  it('can process simple queries', () => {
    const { keys, values } = compileTagMapEntries([
        { value: 1, tag: { cat1: 'val1', cat2: 'val1' } },
        { value: 2, tag: { cat1: 'val2', cat2: 'val1' } },
        { value: 3, tag: { cat1: 'val3', cat2: 'val1' } },
        { value: 4, tag: { cat1: 'val1', cat2: 'val2' } },
        { value: 5, tag: { cat1: 'val2', cat2: 'val2' } },
        { value: 6, tag: { cat1: 'val3', cat2: 'val2' } },
      ]),
      map = new TagMapSubset(keys, values)

    expect(map.subset({}).sort()).toEqual([])
    expect(map.subset({ cat1: 'val1' }).sort()).toEqual([])
    expect(map.subset({ cat2: 'val2' }).sort()).toEqual([])
    expect(map.subset({ cat1: 'val1', cat2: 'val2' }).sort()).toEqual([4])
  })
  it('can combine duplicate entries', () => {
    const { keys, values } = compileTagMapEntries([
        { value: 1, tag: { cat1: 'val1' } },
        { value: 2, tag: { cat1: 'val1' } },
      ]),
      map = new TagMapSubset(keys, values)

    expect(map.subset({ cat1: 'val1' }).sort()).toEqual([1, 2])
  })
  it('can support multiple-word lookup', () => {
    const keys = compileTagMapKeys([
      tagList('cat1', 8),
      undefined,
      tagList('cat2', 16),
    ])
    const values = compileTagMapValues(keys, [
        { value: 1, tag: { cat1: 'val0' } },
        { value: 2, tag: { cat1: 'val1', cat2: 'val0' } },
      ]),
      map = new TagMapSubset(keys, values)

    expect(map.subset({ cat1: 'val0', cat2: 'val3' })).toEqual([1])
    expect(map.subset({ cat1: 'val1', cat2: 'val3' })).toEqual([])
    expect(map.subset({ cat1: 'val1', cat2: 'val0' })).toEqual([2])
  })
})

function compileTagMapEntries<V>(entries: TagMapEntries<V>): {
  keys: RawTagMapKeys
  values: RawTagMapValues<V>
} {
  const tags = new Map<string, Set<string>>()
  for (const { tag } of entries) {
    for (const [cat, val] of Object.entries(tag)) {
      if (val == null) continue
      if (!tags.has(cat)) tags.set(cat, new Set())
      tags.get(cat)!.add(val)
    }
  }
  const keys = compileTagMapKeys(
    [...tags].map(([category, val]) => ({
      category,
      values: new Set([...val]),
    }))
  )
  const values = compileTagMapValues(new TagMapKeys(keys), entries)
  return { keys, values }
}
