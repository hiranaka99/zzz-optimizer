import { setDebugMode } from '../util'
import { compileTagMapKeys } from './compilation'
import { DedupTags } from './dedup'
import { TagMapKeys } from './keys'

function tagList(category: string, n: number) {
  return { category, values: new Set([...Array(n)].map((_, i) => `val${i}`)) }
}

describe('TagMapKeys', () => {
  describe('compileTagMapKeys', () => {
    it('reserves stable masks for growing categories and rejects overflow', () => {
      const compile = (count: number) =>
        new TagMapKeys(
          compileTagMapKeys([
            { ...tagList('q', count), bits: 4 },
            tagList('fixed', 2),
          ])
        )
      const tag = { q: 'val0', fixed: 'val1' }
      expect(compile(1).getMask(tag)).toEqual(compile(15).getMask(tag))
      expect(() => compile(16)).toThrow(/q/)
    })
    it('can encode 32 bits in one word', () => {
      const keys = compileTagMapKeys(
        [...Array(8)].map((_, i) => tagList(`cat${i}`, 15))
      )
      // Each of the eights categories requires 4 bit, requiring exactly 32-bit in total
      expect(keys.tagLen).toEqual(1)
    })
    describe('can encode multiple words', () => {
      test('automatically', () => {
        const keys = compileTagMapKeys([
          ...[...Array(7)].map((_, i) => tagList(`cat${i}`, 8)),
          tagList('cat8', 16),
        ])
        // Each of the first seven categories requires 4 bit, and the last category requires 5 bits
        expect(keys.tagLen).toEqual(2)
      })
      test('explicitly', () => {
        const keys = compileTagMapKeys([
          tagList('cat1', 8),
          undefined, // Jump to the next byte
          tagList('cat2', 16),
        ])
        expect(keys.tagLen).toEqual(2)
      })
    })
    it('can support full tag list', () => {
      const compiled = compileTagMapKeys([
          tagList('cat1', 15),
          tagList('cat2', 15),
        ]),
        keys = new TagMapKeys(compiled)

      // Each category occupies exactly four bits and supports up to fifteen entries, meaning that all
      // entries use every possible bit patterns. If the allocation of both categories overlap, we would
      // see some weird behaviours.

      const list = new Set<number>([keys.get({})[0]!])
      for (let i = 0; i < 15; i++)
        for (let j = 0; j < 15; j++)
          list.add(keys.get({ cat1: `val${i}`, cat2: `val${j}` })[0]!)
      for (let i = 0; i < 15; i++) {
        list.add(keys.get({ cat1: `val${i}` })[0]!)
        list.add(keys.get({ cat2: `val${i}` })[0]!)
      }

      expect(list.size).toEqual(16 * 16)
      expect(Math.max(...list)).toBeLessThanOrEqual(16 * 16)
    })
  })

  describe('tag overrides', () => {
    const keys = new TagMapKeys(
      compileTagMapKeys([
        { ...tagList('a', 3), bits: 31 },
        tagList('flag', 1),
        tagList('b', 3),
        tagList('c', 3),
      ])
    )

    it('reuses unchanged tags and keeps multi-word IDs stable across overrides', () => {
      const tags = new DedupTags(keys)
      const base = tags.at({ a: 'val0', flag: 'val0', b: 'val1' })
      const extra = Object.freeze({ b: 'val2', c: 'val1' })
      const buffer = keys.scratch.buffer
      const changed = base.with(extra)
      expect(changed.id.buffer).not.toBe(buffer)
      expect(changed.id).toEqual(keys.get({ ...base.tag, ...extra }))
      expect(changed.with(extra)).toBe(changed)
      expect(changed.with({ b: 'val1', c: null })).toBe(base)
      const clear = Object.freeze({ flag: null, b: null })
      expect(base.with(clear)).toBe(tags.at({ a: 'val0' }))
      expect(changed.with(clear)).toBe(tags.at({ a: 'val0', c: 'val1' }))
      expect(base.with(extra)).toBe(changed)
      expect(keys.scratch.buffer).toBe(buffer)
    })

    it('rereads mutable overrides and ignores inherited categories', () => {
      const tags = new DedupTags(keys)
      const base = tags.at({ a: 'val0', b: 'val1' })
      const extra = { a: 'val0' }
      Object.setPrototypeOf(extra, { b: null })
      expect(base.with(extra)).toBe(base)
      extra.a = 'val2'
      expect(base.with(extra)).toBe(tags.at({ a: 'val2', b: 'val1' }))
    })

    it('validates even cached overrides in debug mode and allows explicit clears', () => {
      const tags = new DedupTags(keys)
      const base = tags.at({ a: 'val0' })
      const unknown = Object.freeze({ a: 'missing' })
      const cleared = tags.at({})
      expect(base.with(unknown)).toBe(cleared)
      setDebugMode(true)
      try {
        expect(keys.getMask({ a: null })).toEqual(keys.getMask({}))
        expect(() => keys.get(unknown)).toThrow(/a:missing/)
        expect(() => keys.getMask(unknown)).toThrow(/a:missing/)
        expect(() => base.with(unknown)).toThrow(/a:missing/)
        expect(() => base.with({ a: undefined })).toThrow(/a:undefined/)
        expect(base.with({ a: null })).toBe(cleared)
      } finally {
        setDebugMode(false)
      }
    })
  })
})
