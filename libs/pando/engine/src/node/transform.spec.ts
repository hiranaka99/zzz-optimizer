import { compileTagMapKeys, TagMapSubsetValues } from '../tag'
import { addCustomOperation } from '../util'
import { Calculator } from './calc'
import {
  cmpEq,
  cmpGE,
  constant,
  custom,
  lookup,
  max,
  min,
  prod,
  read,
  subscript,
  sum,
  sumfrac,
  tag,
} from './construction'
import type { AnyTagFree, NumTagFree } from './transform'
import { compile, detach, mapBottomUp } from './transform'

const unused = () => {
  throw new Error('unused')
}
addCustomOperation('foo', {
  range: unused,
  monotonicity: unused,
  calc: (args) => {
    const [a, b, _, d] = args as number[]
    return a + b + d
  },
})
addCustomOperation('bar', {
  range: unused,
  monotonicity: unused,
  calc: (args) => {
    const [a, b, c, d] = args as string[]
    return [d, c, b, a].join('/')
  },
})

describe('optimization', () => {
  const read0 = read({ q: '0' })
  const read1 = read({ q: '1' })
  const x = [
    sum(3, 4, 5, read0), // Multiple consts
    sum(3, sum(4, sum(5)), read1), // Nested consts
    cmpGE(2, 1, read0, read1), // Const branching
    cmpGE(read1, 1, 3, 3), // Futile branching
  ]

  test('bottom-up transforms preserve shared subgraphs after replacing a leaf', () => {
    const shared = sum(1, read0)
    const [root, child] = mapBottomUp([prod(shared, shared), shared], (n) =>
      n === read0 ? read1 : n
    )
    expect(root.x[0]).toBe(child)
    expect(root.x[1]).toBe(child)
    expect(compile([root], 'q', 1)([{ 1: 2 }])).toEqual([9])
  })

  test('detach shares accumulated reads across target and filter roots by accumulator', () => {
    const tag = { q: 'total' }
    const keys = compileTagMapKeys([
      { category: 'q', values: new Set(['total', '0']) },
    ])
    const calc = new Calculator(
      keys,
      new TagMapSubsetValues<NumTagFree>(keys, [
        { tag, value: read0 },
        { tag, value: constant(3) },
      ])
    )
    const roots = detach(
      [prod(2, read(tag, 'sum')), read({ ...tag }, 'sum'), read(tag, 'prod')],
      calc,
      (tag) => (tag['q'] === '0' ? tag : undefined)
    )
    expect(compile(roots, 'q', 1)([{ 0: 4 }])).toEqual([14, 7, 12])
    expect(roots[0].x[1]).toBe(roots[1])
  })

  test('detach preserves shared arithmetic within each tag context', () => {
    const calc = new Calculator(
      compileTagMapKeys([
        { category: 'q', values: new Set(['0']) },
        { category: 'src', values: new Set(['a', 'b']) },
      ])
    )
    const gain = prod(2, read0)
    const roots = detach(
      [
        tag(sum(gain, gain), { src: 'a' }),
        tag(gain, { src: 'a' }),
        tag(gain, { src: 'b' }),
      ],
      calc,
      (t) => ({ q: t['src']! })
    )
    expect(compile(roots, 'q', 1)([{ a: 3, b: 5 }])).toEqual([12, 6, 10])
    expect(roots[0].x[0]).toBe(roots[1])
    expect(roots[0].x[1]).toBe(roots[1])
  })

  test('compile', () => {
    const compiled = compile(x, 'q', 2)

    // Empty entries
    expect(compiled([{}, {}])).toEqual([12, 12, 0, 3])
    // Entries with non-overlapping values
    expect(compiled([{ 0: 3 }, { 1: 4 }])).toEqual([15, 16, 3, 3])
    // Entries with overlapping values
    expect(
      compiled([
        { 0: 1, 1: 2 },
        { 0: 2, 1: 2 },
      ])
    ).toEqual([15, 16, 3, 3])
  })
  describe('compile computation', () => {
    function runCompile(n: AnyTagFree): number | string {
      return compile([n], '', 0)([])[0]
    }
    test('arithmetic', () => {
      expect(runCompile(sum(1, 2, 3, 4))).toEqual(10)
      expect(runCompile(prod(1, 2, 3, 4))).toEqual(24)
      expect(runCompile(min(1, 2, 3, 4))).toEqual(1)
      expect(runCompile(max(1, 2, 3, 4))).toEqual(4)
      expect(runCompile(sumfrac(1, 2))).toEqual(1 / (1 + 2))
      expect(runCompile(sumfrac(2, 1))).toEqual(2 / (2 + 1))
    })
    test('branching', () => {
      // Check all branches
      expect(runCompile(cmpEq(1, 1, 3, 4))).toEqual(3)
      expect(runCompile(cmpEq(1, 2, 3, 4))).toEqual(4)
      // Check string
      expect(runCompile(cmpEq('a', 'a', 'c', 'd'))).toEqual('c')
      expect(runCompile(cmpEq('a', 'b', 'c', 'd'))).toEqual('d')
      // Check trichotomy
      expect(runCompile(cmpGE(1, 1, 3, 4))).toEqual(3)
      expect(runCompile(cmpGE(1, 2, 3, 4))).toEqual(4)
      expect(runCompile(cmpGE(2, 1, 3, 4))).toEqual(3)
      // Check subscript & lookup
      expect(runCompile(subscript(2, [1, 2, 3, 4]))).toEqual(3)
      expect(runCompile(subscript(2, ['a', 'b', 'c', 'd']))).toEqual('c')
      expect(runCompile(lookup('c', { a: 1, b: 2, c: 3, d: 4 }))).toEqual(3)
      // Lookup default branch
      expect(runCompile(lookup('X', { a: 1, b: 2, c: 3, d: 4 }))).toEqual(
        Number.NaN
      )
    })
    test('custom computation', () => {
      expect(runCompile(custom('foo', 1, 2, 3, 4))).toEqual(7)
      expect(runCompile(custom('bar', 'a', 'b', 'c', 'd'))).toEqual('d/c/b/a')
    })
  })
})
