import type { AnyNode, ReRead } from '@genshin-optimizer/pando/engine'
import {
  cmpEq,
  compileTagMapKeys,
  compileTagMapValues,
  constant,
  max,
  min,
  prod,
  sum,
} from '@genshin-optimizer/pando/engine'
import { Calculator } from './calculator'
import type { Tag, TagMapNodeEntries } from './read'
import { nonStackingTeamDataEntries, Read, usedQ } from './read'
import type { Trace, TraceStat } from './trace'
import { statBreakdown, statParts, statsIn } from './trace'

// A small game with two members, A and B, each with a sheet of their own.
const reader = new Read<Tag>({}, undefined)
const stat = (et: string, qt: string, q: string, sheet = 'agg') =>
  reader.withTag({ et, qt, q, sheet })
const own = (qt: string, q: string) => stat('own', qt, q)
const members = ['A', 'B']

const wiring: TagMapNodeEntries<Tag> = [
  own('final', 'crit_').add(
    sum(own('initial', 'crit_'), own('combat', 'crit_'))
  ),
  own('common', 'cappedCrit_').add(
    max(min(own('final', 'crit_'), constant(1)), constant(0))
  ),
  own('final', 'atk').add(own('initial', 'atk')),
  // HP has a percentage and a flat bonus at each stage
  own('initial', 'hp').add(
    prod(own('base', 'hp'), sum(1, own('initial', 'hp_')))
  ),
  own('final', 'hp').add(
    sum(
      prod(own('initial', 'hp'), sum(1, own('combat', 'hp_'))),
      own('combat', 'hp')
    )
  ),
  ...members.flatMap((src) => [
    reader.with('et', 'team').add(reader.withTag({ src, et: 'own' })),
    ...members.map((dst) =>
      reader
        .withTag({ et: 'own', sheet: 'agg', src: dst })
        .reread(reader.withTag({ et: 'teamBuff', src, dst, name: null }))
    ),
    reader
      .withTag({ et: 'enemy', sheet: 'agg' })
      .reread(reader.withTag({ et: 'enemyDeBuff', src, name: null })),
    reader
      .withTag({ src, sheet: 'agg' })
      .reread(reader.withTag({ sheet: src })),
    reader
      .withTag({ src, sheet: 'agg' })
      .reread(reader.withTag({ sheet: 'set' })),
  ]),
  ...nonStackingTeamDataEntries(members),
]

function calculator(...entries: TagMapNodeEntries<Tag>) {
  const all = [...wiring, ...entries]
  const values = (cat: string) =>
    new Set(
      all.flatMap(({ tag, value }) =>
        [tag, value.tag]
          .map((tag) => tag?.[cat as 'q'])
          .filter((v): v is string => !!v)
      )
    )
  const keys = compileTagMapKeys([
    ...['et', 'src', 'dst', 'sheet', 'qt', 'name', 'move'].map((category) => ({
      category,
      values: values(category),
    })),
    { category: 'q', values: usedQ },
  ])
  class Sums extends Calculator {
    override defaultAccu(tag: Tag) {
      return tag.qt === 'common' || tag.qt?.startsWith('stack')
        ? undefined
        : ('sum' as const)
    }
  }
  return new Sums(keys, compileTagMapValues<AnyNode | ReRead>(keys, all))
}

/** The stat's value and sources, checked against the real calculation. */
function traced(calc: Calculator, tag: Tag) {
  const read = reader.withTag({ et: 'own', sheet: 'agg', src: 'A', ...tag })
  const { val, total, limits, terms } = statBreakdown(calc.traceStat(read.tag))
  expect(val).toBe(calc.compute(read).val)
  return {
    val,
    total,
    limits,
    sources: terms.map((term) =>
      term.type === 'source'
        ? `${term.member} ${term.entry.tag.sheet} ${term.val}`
        : `${term.type} ${term.val}`
    ),
  }
}

const finalCrit = { qt: 'final', q: 'crit_' }
for (const q of ['crit_', 'cappedCrit_', 'atk', 'hp', 'hp_', 'has', 'res_'])
  usedQ.add(q)

describe('Calculator.traceStat', () => {
  it('lists who supplied each contribution and from which sheet', () => {
    const calc = calculator(
      stat('own', 'initial', 'crit_', 'A').add(0.05),
      stat('own', 'combat', 'crit_', 'A').add(0.25),
      stat('teamBuff', 'combat', 'crit_', 'B').add(0.125)
    )
    expect(traced(calc, finalCrit)).toMatchObject({
      val: 0.425,
      sources: ['A A 0.05', 'A A 0.25', 'B B 0.125'],
    })
  })

  it('lists only what applies to the hit', () => {
    const calc = calculator(
      stat('own', 'combat', 'crit_', 'A')
        .with('move' as 'q', 'ult')
        .add(0.5),
      stat('own', 'combat', 'crit_', 'A').name('hit').add(0.25),
      stat('own', 'combat', 'crit_', 'A').add(0.125)
    )
    const hit = (move: string, name: string) =>
      traced(calc, { ...finalCrit, move, name } as Tag).sources
    expect(hit('ult', 'other')).toEqual(['A A 0.125', 'A A 0.5'])
    expect(hit('basic', 'hit')).toEqual(['A A 0.125', 'A A 0.25'])
  })

  it('lists what is entered on the enemy before the debuffs of members', () => {
    const calc = calculator(
      stat('enemyDeBuff', 'debuffed', 'res_', 'A').add(0.25),
      stat('enemyDeBuff', 'debuffed', 'res_', 'B').add(0.125),
      stat('enemy', 'debuffed', 'res_').add(0.5)
    )
    expect(
      traced(calc, { et: 'enemy', src: null, qt: 'debuffed', q: 'res_' })
    ).toMatchObject({
      val: 0.875,
      sources: ['undefined agg 0.5', 'A A 0.25', 'B B 0.125'],
    })
  })

  it('counts a non-stacking buff once, under the member whose copy applies', () => {
    const holding = (...holders: string[]) =>
      calculator(
        ...stat('teamBuff', 'combat', 'crit_')
          .addOnce(
            'set',
            cmpEq(
              reader.withTag({ et: 'own', qt: 'gear', q: 'has' }).sum,
              1,
              0.5
            )
          )
          .map(({ tag, value }) => ({ tag: { ...tag, sheet: 'set' }, value })),
        ...holders.map((src) =>
          reader.withTag({ et: 'own', src, qt: 'gear', q: 'has' }).add(1)
        )
      )
    expect(traced(holding('A'), finalCrit).sources).toEqual(['A set 0.5'])
    expect(traced(holding('A', 'B'), finalCrit).sources).toEqual(['B set 0.5'])
  })

  it('leaves out what gives 0', () => {
    const calc = calculator(
      stat('own', 'combat', 'crit_', 'A').add(0),
      stat('teamBuff', 'combat', 'crit_', 'B').add(0)
    )
    expect(traced(calc, finalCrit).sources).toEqual([])
  })

  it('still lists sources that cancel each other out', () => {
    const calc = calculator(
      stat('own', 'combat', 'crit_', 'A').add(0.5),
      stat('teamBuff', 'combat', 'crit_', 'B').add(-0.5)
    )
    expect(traced(calc, finalCrit)).toMatchObject({
      val: 0,
      sources: ['A A 0.5', 'B B -0.5'],
    })
  })

  it.each([
    [0.75, 0.75, []],
    [1.25, 1, [{ op: 'min', val: 1 }]],
    [-0.5, 0, [{ op: 'max', val: 0 }]],
  ])(
    'tells a limited stat of %s apart from its sources',
    (total, val, limits) => {
      const calc = calculator(stat('own', 'combat', 'crit_', 'A').add(total))
      expect(traced(calc, { qt: 'common', q: 'cappedCrit_' })).toEqual({
        val,
        total,
        limits,
        sources: [`A A ${total}`],
      })
    }
  )

  it('attributes a number entered directly on a stat, on no sheet of its own', () => {
    const calc = calculator(
      reader
        .withTag({
          et: 'own',
          sheet: 'agg',
          src: 'A',
          qt: 'initial',
          q: 'crit_',
        })
        .add(0.05)
    )
    expect(traced(calc, finalCrit).sources).toEqual(['A agg 0.05'])
  })

  it('credits what a sheet only passes on to the sheet it comes from', () => {
    // B keeps a bonus on their own sheet, and A's sheet adds it as it is
    const kept = reader.withTag({
      et: 'own',
      src: 'B',
      sheet: 'B',
      qt: 'gear',
      q: 'has',
    })
    const calc = calculator(
      kept.add(0.25),
      stat('own', 'combat', 'crit_', 'A').add(kept.sum),
      stat('own', 'combat', 'crit_', 'A').add(prod(kept.sum, 0.5))
    )
    expect(traced(calc, finalCrit)).toMatchObject({
      val: 0.375,
      sources: ['B B 0.25', 'A A 0.125'],
    })
  })

  it.each([
    ['highest', max, ['B B 0.5']],
    ['lowest', min, ['A A 0.25']],
  ] as const)(
    'lists only the %s of several values, where that is the one that applies',
    (_, pick, sources) => {
      const calc = calculator(
        stat('own', 'initial', 'res_', 'A').add(0.25),
        stat('teamBuff', 'combat', 'res_', 'B').add(0.5),
        own('final', 'res_').add(
          pick(own('initial', 'res_'), own('combat', 'res_'))
        )
      )
      const tag = { qt: 'final', q: 'res_' }
      expect(traced(calc, tag).sources).toEqual(sources)

      const added = calculator(
        stat('own', 'initial', 'res_', 'A').add(0.25),
        stat('teamBuff', 'combat', 'res_', 'B').add(0.5),
        stat('own', 'base', 'res_', 'A').add(0.125),
        own('final', 'res_').add(
          sum(
            own('base', 'res_'),
            pick(own('initial', 'res_'), own('combat', 'res_'))
          )
        )
      )
      expect(traced(added, tag).sources).toEqual(['A A 0.125', ...sources])
    }
  )

  it('keeps what a source scales on, and parts that are not a sum', () => {
    const calc = calculator(
      stat('own', 'initial', 'atk', 'B').add(1000),
      stat('teamBuff', 'combat', 'crit_', 'B').add(
        prod(stat('own', 'final', 'atk'), 0.0001)
      ),
      own('combat', 'crit_').add(prod(own('initial', 'crit_'), 0.5)),
      stat('own', 'initial', 'crit_', 'A').add(0.5)
    )
    const { terms, val } = statBreakdown(
      calc.traceStat({ et: 'own', sheet: 'agg', src: 'A', ...finalCrit })
    )
    expect(val).toBeCloseTo(0.85)
    expect(terms).toMatchObject([
      { type: 'source', member: 'A', val: 0.5 },
      {
        type: 'source',
        member: 'B',
        formula: {
          op: 'prod',
          terms: [
            {
              type: 'stat',
              val: 1000,
              tag: { src: 'B', qt: 'final', q: 'atk' },
            },
            { type: 'const' },
          ],
        },
      },
      { type: 'math', op: 'prod', val: 0.25 },
    ])
  })
})

const finalHp = (...entries: TagMapNodeEntries<Tag>) =>
  calculator(...entries).traceStat({
    et: 'own',
    sheet: 'agg',
    src: 'A',
    qt: 'final',
    q: 'hp',
  })
const values = (terms: Trace[]) => terms.map(({ val }) => val)
const listed = (trace: Trace) => values(statBreakdown(trace).terms)

describe('statParts', () => {
  const initial = [
    stat('own', 'base', 'hp', 'A').add(1000),
    stat('own', 'initial', 'hp_', 'A').add(0.25),
    stat('own', 'initial', 'hp', 'A').add(100),
  ]

  it('splits each stage of a stat into base, percentage and flat', () => {
    const trace = finalHp(
      ...initial,
      stat('teamBuff', 'combat', 'hp_', 'B').add(0.5),
      stat('own', 'combat', 'hp', 'A').add(200),
      stat('own', 'final', 'hp', 'A').add(10)
    )
    expect(trace.val).toBe(2235)
    const final = statParts(trace)!
    expect(final.stat).toBe(trace)
    expect(final.base).toMatchObject({ val: 1350, tag: { qt: 'initial' } })
    expect(final.percent).toMatchObject({ val: 0.5, tag: { q: 'hp_' } })
    expect(final.flat.val).toBe(210)
    expect(values(final.flat.terms).sort()).toEqual([10, 200])

    const first = statParts(final.base)!
    expect(first.base).toMatchObject({ val: 1000, tag: { qt: 'base' } })
    expect(first.percent.val).toBe(0.25)
    expect(first.flat.val).toBe(100)
    expect(statParts(first.base)).toBeUndefined()
    expect(listed(first.base)).toEqual([1000])
  })

  it('skips a stage that adds nothing', () => {
    const trace = finalHp(...initial)
    expect(statParts(trace)).toMatchObject({
      stat: { val: 1350, tag: { qt: 'initial' } },
      base: { val: 1000 },
    })
  })

  it('finds no parts in a plain sum', () => {
    const calc = calculator(stat('own', 'combat', 'crit_', 'A').add(0.5))
    const trace = calc.traceStat({
      et: 'own',
      sheet: 'agg',
      src: 'A',
      ...finalCrit,
    })
    expect(statParts(trace)).toBeUndefined()
  })
})

describe('statsIn', () => {
  it('finds the stats of a formula, through reads that are not shown', () => {
    const scaling = stat('own', 'initial', 'hp')
    const trace = finalHp(
      stat('own', 'base', 'hp', 'B').add(500),
      ...stat('teamBuff', 'combat', 'hp')
        .addOnce('B', max(0, sum(prod(scaling, 0.5), prod(scaling, 0.1), -50)))
        .map(({ tag, value }) => ({ tag: { ...tag, sheet: 'B' }, value }))
    )
    const [buff] = statBreakdown(trace).terms
    expect(buff).toMatchObject({ type: 'source', member: 'B', val: 250 })
    const isHp = ({ q }: Tag) => q === 'hp'
    const stats: TraceStat[] = statsIn(buff, isHp)
    expect(stats).toHaveLength(1)
    expect(stats[0]).toMatchObject({
      val: 500,
      tag: { src: 'B', qt: 'initial', q: 'hp' },
    })
    expect(statsIn(stats[0], isHp)).toEqual(stats)
  })
})
