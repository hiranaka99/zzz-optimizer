import {
  compileTagMapKeys,
  compileTagMapValues,
  TagMapSubsetValues,
} from '../tag'
import { type CalcResult, Calculator } from './calc'
import {
  cmpGE,
  constant,
  lookup,
  max,
  min,
  prod,
  read,
  sum,
  sumfrac,
} from './construction'
import type { AnyNode } from './type'

const keys = compileTagMapKeys([
  { category: 'cat1', values: new Set([...Array(4)].map((_, i) => `val${i}`)) },
  { category: 'cat2', values: new Set([...Array(4)].map((_, i) => `val${i}`)) },
  { category: 'cat3', values: new Set([...Array(4)].map((_, i) => `val${i}`)) },
])

describe('Calculator', () => {
  it('reuses a static read across key snapshots and respects mutable public overrides', () => {
    const query = read(Object.freeze({ cat1: 'val1', cat2: null }), 'sum')
    for (const values of [
      ['val0', 'val1'],
      ['val1', 'val0'],
    ]) {
      const keys = compileTagMapKeys([
        { category: 'cat1', values: new Set(values) },
        { category: 'cat2', values: new Set(values) },
      ])
      const calc = new Calculator(
        keys,
        compileTagMapValues(keys, [
          { tag: { cat1: 'val1' }, value: constant(3) },
          { tag: { cat2: 'val1' }, value: constant(4) },
        ])
      )
      const context = { cat2: 'val1' }
      expect(calc.withTag(context).compute(query).val).toBe(3)
      expect(calc.gather(context).map((x) => x.val)).toEqual([4])
      context.cat2 = 'val0'
      expect(calc.gather(context)).toEqual([])
      expect(calc.withTag(context).compute(query).val).toBe(3)
    }
  })
  it('uses a published subset index directly and isolates team overrides', () => {
    const tag = { cat1: 'val1' }
    const compile = (n: number) =>
      compileTagMapValues(keys, [{ tag, value: constant(n) }])
    const index = new TagMapSubsetValues(keys.tagLen, compile(3))
    const catalog = new Calculator(keys, index)
    const team = new Calculator(keys, index, compile(4))
    expect(team.compute(read(tag, 'sum')).val).toBe(7)
    expect(catalog.nodes).toBe(index)
    expect(catalog.compute(read(tag, 'sum')).val).toBe(3)
  })
  it('passes only the selected branch to metadata and keeps arithmetic identities', () => {
    type Operand = CalcResult<number | string, unknown[]>
    class Trace extends Calculator<unknown[]> {
      override computeMeta(
        _n: AnyNode,
        _val: number | string,
        x: Operand | Operand[],
        br: Operand[]
      ) {
        return [
          Array.isArray(x) ? x.map((v) => v?.val) : x.val,
          ...br.map((v) => v.val),
        ]
      }
    }
    const calc = new Trace(keys)
    const choice = lookup('b', {
      a: read({ missing: 'tag' }),
      b: sum(2, prod(3, 4)),
    })
    expect(calc.compute(choice)).toEqual({ val: 14, meta: [14, 'b'] })
    expect(calc.compute(cmpGE(2, 3, 9, sumfrac(3, 1))).meta).toEqual([
      0.75, 2, 3,
    ])
    expect(calc.compute(min()).val).toBe(Number.POSITIVE_INFINITY)
    expect(calc.compute(max()).val).toBe(Number.NEGATIVE_INFINITY)
    expect(calc.compute(min(0, -0)).val).toBe(-0)
    expect(calc.compute(max(1, Number.NaN)).val).toBeNaN()
    expect(calc.compute(sum()).val).toBe(0)
    expect(calc.compute(prod()).val).toBe(1)
  })
  it('shares a compiled catalog while isolating team entries and results', () => {
    const tag = { cat1: 'val1' }
    const catalog = compileTagMapValues(keys, [{ tag, value: constant(5) }])
    const base = new Calculator(keys, catalog)
    const team = (value: number) =>
      new Calculator(
        keys,
        catalog,
        compileTagMapValues(keys, [{ tag, value: constant(value) }])
      )
    const first = team(3)
    const second = team(7)
    const query = read(tag, 'sum')
    expect(first.compute(query).val).toBe(8)
    expect(second.compute(query).val).toBe(12)
    expect(base.compute(query).val).toBe(5)
    expect(new Calculator(keys, catalog).nodes).toBe(base.nodes)
    const updated = compileTagMapValues(keys, [{ tag, value: constant(9) }])
    expect(new Calculator(keys, updated).compute(query).val).toBe(9)
  })
  it('is initializable with no entry', () => {
    new Calculator(keys)
  })
  it('can process queries matching multiple entries', () => {
    const calc = new Calculator(
      keys,
      compileTagMapValues(keys, [
        { tag: { cat1: 'val1', cat2: 'val1' }, value: constant(3) },
        {
          tag: { cat1: 'val1', cat2: 'val1', cat3: 'val2' },
          value: constant(4),
        },
      ])
    )

    expect(
      calc
        .gather({ cat1: 'val1', cat2: 'val1', cat3: 'val2' })
        .map((x) => x.val)
        .sort()
    ).toEqual([3, 4])
    expect(calc.gather({})).toEqual([])
  })
  it('can differentiate between under- and overspecified tags', () => {
    const calc = new Calculator(
      keys,
      compileTagMapValues(keys, [
        { tag: { cat1: 'val1' }, value: constant(3) },
        {
          tag: { cat1: 'val1', cat2: 'val1', cat3: 'val2' },
          value: constant(4),
        },
      ])
    )

    expect(
      calc.gather({ cat1: 'val1', cat2: 'val1' }).map((x) => x.val)
    ).toEqual([3])
  })
  it('can detect a nonexistent tag category', () => {
    const calc = new Calculator(keys)
    expect(() => calc.gather({ cat4: 'val1' })).toThrow()
  })

  describe('withTag', () => {
    it('preserves calculator subclasses that require constructor data', () => {
      class TeamCalculator extends Calculator {
        constructor(readonly team: { stats: number[] }) {
          super(
            keys,
            compileTagMapValues(keys, [
              { tag: { cat1: 'val1' }, value: constant(team.stats[0]) },
            ])
          )
        }
      }
      const base = new TeamCalculator({ stats: [42] })
      const tagged = base.withTag({ cat1: 'val1' })
      expect(tagged).toBeInstanceOf(TeamCalculator)
      expect(tagged.team).toBe(base.team)
      expect(tagged.compute(read({})).val).toBe(42)
    })
    // 1 suffix means it includes `cat1:val1`
    const calc = new Calculator(keys)
    const calc1 = calc.withTag({ cat1: 'val1' })
    it('creates a new calculator', () => {
      expect(calc1).not.toBe(calc)
    })
    it('returns old references on the same tags', () => {
      expect(calc.withTag({})).toBe(calc)
      expect(calc.withTag({ cat1: 'val1' })).toBe(calc1)
      expect(calc1.withTag({ cat1: null })).toBe(calc)
      expect(calc1.withTag({})).toBe(calc1)
      expect(calc1.withTag({ cat1: 'val1' })).toBe(calc1)
    })
    it('shares the same cache', () => {
      // Check references rather than values
      const ref = calc.compute(read({}))
      const ref1 = calc.compute(read({ cat1: 'val1' }))
      const refCalc1 = calc1.compute(read({ cat1: null }))
      const ref1Calc1 = calc1.compute(read({}))
      expect(ref1Calc1).not.toBe(ref)
      expect(ref1Calc1).toBe(ref1)
      expect(refCalc1).toBe(ref)
    })
  })
})
