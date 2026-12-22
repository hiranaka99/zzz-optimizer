import { assertUnreachable } from '@genshin-optimizer/common/util'
import type {
  AnyNode,
  CalcOperands,
  CalcResult,
  RawTagMapKeys,
  ReRead,
  TagCache,
  TagMapEntries,
  TagMapEntry,
} from '@genshin-optimizer/pando/engine'
import {
  Calculator as BaseCalculator,
  calculation,
  read,
  TagMapKeys,
  TagMapSubsetValues,
} from '@genshin-optimizer/pando/engine'
import type { Member, Read, Sheet, Tag } from './read'
import { reader } from './read'
import { TraceCalculator, type TraceStat } from './trace'

type MemRec<Member extends string, V> = Partial<Record<Member, V>>
type SingleCondInfo<Sheet extends string> = Partial<
  Record<Sheet, Record<string, string | number>>
>
export type SrcCondInfo<Member extends string, Sheet extends string> = MemRec<
  Member,
  SingleCondInfo<Sheet>
>
/// conds[dst][src][sheet][name]
type CondInfo<Member extends string, Sheet extends string> = MemRec<
  Member,
  SrcCondInfo<Member, Sheet>
>

/// `op`s that appear in `Meta['op']`, inserted by the Calculator.computeMeta
type MetaOp = 'sum' | 'prod' | 'min' | 'max' | 'sumfrac' | 'const'
export interface CalcMeta<Tag_ extends Tag, COp> {
  tag?: Tag_ | undefined
  op: MetaOp | COp
  ops: CalcResult<number, CalcMeta<Tag_, COp>>[]
  usedCats: number
  categoryBits: Readonly<Record<string, number>>
  mentionsName: boolean
  readonly [conditions]?: Provenance | undefined
  readonly conds: CondInfo<Member<Tag_> | 'All', Sheet<Tag_>>
}

const emptyConds = Object.freeze({})
// Keep the reduction order and share subtrees. Building a parent never
// copies a child's four-level condition map.
const conditions = Symbol('conditions')
type Provenance = {
  resolved?: CondInfo<string, string>
} & (
  | { left: Provenance; right: Provenance }
  | { dst: string; src: string; sheet: string; q: string; val: number | string }
)

function join(a?: Provenance, b?: Provenance) {
  if (!a || a === b) return b
  return b ? { left: a, right: b } : a
}

function resolve(tree?: Provenance): CondInfo<string, string> {
  if (!tree) return emptyConds
  if (tree.resolved) return tree.resolved
  if ('left' in tree)
    return (tree.resolved = merge(resolve(tree.left), resolve(tree.right)))
  const { dst, src, sheet, q, val } = tree
  return (tree.resolved = { [dst]: { [src]: { [sheet]: { [q]: val } } } })
}

class Metadata<T extends Tag, COp> implements CalcMeta<T, COp> {
  readonly [conditions]: Provenance | undefined
  constructor(
    readonly op: MetaOp | COp,
    readonly ops: CalcMeta<T, COp>['ops'],
    readonly tag: T | undefined,
    readonly usedCats: number,
    readonly categoryBits: Readonly<Record<string, number>>,
    readonly mentionsName: boolean,
    tree?: Provenance
  ) {
    this[conditions] = tree
  }

  get conds(): CalcMeta<T, COp>['conds'] {
    return resolve(this[conditions])
  }
}

const emptyOps = Object.freeze([]) as never[]
const { arithmetic } = calculation

// A category needs only one bit here, regardless of how many values it can
// take in the tag store. Tagged views share the calculator's bit assignments.
const bitAssignments = new WeakMap<object, Readonly<Record<string, number>>>()
function categoryBits(data: object) {
  const cached = bitAssignments.get(data)
  if (cached) return cached
  const keys = Object.keys(data)
  if (keys.length > 32)
    throw new Error('Calculator supports up to 32 tag categories')
  const bits = Object.freeze(
    Object.fromEntries(keys.map((key, i) => [key, 1 << i]))
  )
  bitAssignments.set(data, bits)
  return bits
}

function mask(bits: Record<string, number>, tag: Tag, skipNull = false) {
  let used = 0
  for (const key in tag)
    if (Object.hasOwn(tag, key) && (!skipNull || tag[key] != null))
      used |= bits[key]!
  return used
}

type FormulaIndex = TagMapSubsetValues<AnyNode | ReRead>
// Made on the first trace, and shared by the tagged views of a calculator.
const traceCalculators = new WeakMap<FormulaIndex, TraceCalculator>()
// Where contributions from every sheet meet, by convention.
const gatheringSheets: ReadonlySet<string> = new Set(['agg', 'iso', 'static'])
const statNames = new WeakMap<FormulaIndex, ReadonlySet<number>>()
const noName = Object.freeze({ name: null })

/** For sheets where names qualify entries and are never read with tagVal. */
export function indexFormulas(
  snapshot: RawTagMapKeys,
  entries: TagMapEntries<AnyNode | ReRead>,
  base?: FormulaIndex,
  order?: (
    a: TagMapEntry<AnyNode | ReRead>,
    b: TagMapEntry<AnyNode | ReRead>
  ) => number
) {
  const keys = TagMapKeys.forSnapshot(snapshot)
  const index = TagMapSubsetValues.fromEntries(keys, entries, base, order)
  const inherited = base && statNames.get(base)
  if (base && !inherited) return index
  let added: Set<number> | undefined
  for (const { tag } of entries) {
    const { name, qt } = tag
    if (!name || qt === 'formula' || qt === 'listing') continue
    const id = keys.data['name']!.ids[name]!
    if (!inherited?.has(id)) (added ??= new Set(inherited)).add(id)
  }
  statNames.set(index, added ?? inherited ?? new Set())
  return index
}

export class Calculator<
  Tag_ extends Tag = Tag,
  COp extends string = string, // values of supported Custom['ex'] if any
> extends BaseCalculator<CalcMeta<Tag_, COp>> {
  private readonly statNames = statNames.get(this.nodes)
  private readonly nameKey = this.cache.keys.data['name']

  protected override gatherCache<M>(cache: TagCache<M>): TagCache<M> {
    const { tag } = cache
    if (
      !tag['name'] ||
      !this.statNames ||
      !this.nameKey ||
      tag['qt'] === 'formula' ||
      tag['qt'] === 'listing' ||
      tag['et'] === 'display'
    )
      return cache
    const { mask, offset } = this.nameKey
    return this.statNames.has(cache.id[offset]! & mask)
      ? cache
      : cache.with(noName)
  }

  private readonly bits = categoryBits(this.cache.keys.data)
  private readonly constantMeta: CalcMeta<Tag_, COp> = Object.freeze({
    op: 'const',
    ops: emptyOps,
    conds: emptyConds,
    usedCats: 0,
    categoryBits: this.bits,
    mentionsName: false,
  })

  override computeMeta(
    n: AnyNode,
    val: number | string,
    x: CalcOperands<CalcMeta<Tag_, COp>>,
    br: CalcResult<number | string, CalcMeta<Tag_, COp>>[],
    tag: Tag_ | undefined
  ): CalcMeta<Tag_, COp> {
    if (n.op === 'const') return this.constantMeta
    const bits = this.bits
    if (n.op === 'vtag') return { ...this.constantMeta, usedCats: bits[n.ex]! }

    // Dependencies include conditions and operands even if they disappear
    // from the displayed formula. Only displayed operands contribute names.
    let ops = (Array.isArray(x) ? x : emptyOps) as CalcMeta<Tag_, COp>['ops']
    let single = Array.isArray(x) ? undefined : x
    let usedCats = single?.meta.usedCats ?? 0
    let conds = single?.meta[conditions]
    for (const { meta } of ops) {
      usedCats |= meta.usedCats
      conds = join(conds, meta[conditions])
    }
    for (const { meta } of br) {
      usedCats |= meta.usedCats
      conds = join(conds, meta[conditions])
    }

    if (n.op === 'read') {
      if (!ops.length) usedCats = mask(bits, n.tag, true)
      if (tag?.qt === 'cond') {
        const { src, dst, sheet, q } = tag
        if (src && sheet && q)
          conds = join(conds, { dst: dst ?? 'All', src, sheet, q, val })
      }
    }

    const op = n.op === 'read' ? (n.ex ?? 'unique') : n.op
    let displayOp: MetaOp | COp = 'const'
    switch (op) {
      case 'sum':
      case 'prod':
      case 'min':
      case 'max':
      case 'sumfrac':
        if (ops.length > 1) {
          const identity = arithmetic[op](emptyOps)
          let kept: typeof ops | undefined
          for (let i = 0; i < ops.length; i++) {
            const term = ops[i]!
            if (
              term.val !== identity ||
              (op === 'prod' && isNamedMeta(term.meta)) ||
              (op === 'sum' && this.keepsZeroTerm(val as number, term.meta))
            )
              kept?.push(term)
            else kept ??= ops.slice(0, i)
          }
          if (kept) ops = kept
        }
        if (ops.length === 1) single = ops[0]
        if (ops.length) displayOp = op
        break
      case 'unique':
        single = ops[0]
        break
      case 'custom':
        displayOp = n.ex
        break
      case 'tag':
      case 'dtag':
      case 'subscript':
      case 'match':
      case 'thres':
      case 'lookup':
        break
      default:
        assertUnreachable(op)
    }

    if (single) {
      const { meta } = single
      const inline = n.op === 'tag' && !!n.tag['q']
      const keepName = (n.op === 'read' || inline) && isNamedTag(tag)
      // Preserve a named part of an inline formula or a constant from
      // another entity (e.g. an enemy stat) underneath the outer name.
      if (
        keepName &&
        isNamedMeta(meta) &&
        meta.tag !== tag &&
        (inline || (meta.op === 'const' && meta.tag!.et !== tag!.et))
      ) {
        displayOp = 'sum'
        ops = [single as CalcResult<number, CalcMeta<Tag_, COp>>]
      } else {
        if (meta.tag && !keepName) tag = meta.tag
        // A collapsed conditional with no new conditions keeps its own
        // qualifiers. With no conditions, qualifiers come from all inputs.
        const original = meta[conditions]
        if (
          original &&
          (original === conds ||
            (usedCats !== meta.usedCats &&
              resolve(original) === resolve(conds)))
        )
          usedCats = meta.usedCats
        if (n.op === 'tag') usedCats |= mask(bits, n.tag)
        if (n.op === 'dtag') for (const key of n.ex) usedCats |= bits[key]!
        if (
          tag === meta.tag &&
          usedCats === meta.usedCats &&
          conds === original
        )
          return meta
        return new Metadata<Tag_, COp>(
          meta.op,
          meta.ops,
          tag,
          usedCats,
          bits,
          meta.mentionsName || named(tag, usedCats, bits),
          conds
        )
      }
      if (n.op === 'tag') usedCats |= mask(bits, n.tag)
    }

    return new Metadata<Tag_, COp>(
      displayOp,
      ops,
      tag,
      usedCats,
      bits,
      named(tag, usedCats, bits) || ops.some(mentionsName),
      conds
    )
  }

  /** Whether a zero term still helps explain a sum in a formula tooltip. */
  protected keepsZeroTerm(total: number, term: CalcMeta<Tag_, COp>): boolean {
    return Math.abs(total - 1) < 1e-6 && term.mentionsName
  }

  override markGathered(
    _tag: Tag_,
    entryTag: Tag_,
    _n: AnyNode,
    result: CalcResult<string | number, CalcMeta<Tag_, COp>>
  ): CalcResult<string | number, CalcMeta<Tag_, COp>> {
    const { val, meta } = result
    const usedCats = meta.usedCats | mask(this.bits, entryTag)
    if (usedCats === meta.usedCats) return result
    return {
      val,
      meta: new Metadata<Tag_, COp>(
        meta.op,
        meta.ops,
        meta.tag,
        usedCats,
        this.bits,
        meta.mentionsName || named(meta.tag, usedCats, this.bits),
        meta[conditions]
      ),
    }
  }

  /**
   * Where a stat comes from: the sheets and members behind its value, found
   * with the same matching as the value itself. See `statBreakdown`.
   *
   * Nothing is traced until this is called, so only call it when a player asks.
   * @param tag the complete tag of the stat for one hit, i.e. `meta.tag` of its
   * computed value. This calculator's own tag is not added to it.
   */
  traceStat(tag: Tag_): TraceStat {
    let tracer = traceCalculators.get(this.nodes)
    if (!tracer) {
      tracer = new TraceCalculator(this, {
        defaultAccu: (tag) => this.defaultAccu(tag as Tag_),
        gatherCache: (cache) => this.gatherCache(cache),
        isSourceSheet: (sheet) => !gatheringSheets.has(sheet),
      })
      traceCalculators.set(this.nodes, tracer)
    }
    return tracer.compute(read(tag)).meta as TraceStat
  }

  private readonly listings = new WeakMap<
    TagCache<CalcMeta<Tag_, COp>>,
    Read<Tag_>[]
  >()
  // Listings wrap their visibility expression in a tag naming the target.
  // Evaluate with a separate cache so condition checks neither build tooltip
  // trees nor leave incomplete metadata behind for a later gather.
  private readonly visibility = new ListingCalculator<Tag_>(
    this.cache.keys,
    this.nodes,
    (tag) => this.defaultAccu(tag)
  )

  listFormulas(read: Read<Tag_>): Read<Tag_>[] {
    const cache = this.cache.with(read.tag)
    const cached = this.listings.get(cache)
    if (cached) return cached
    const formulas: Read<Tag_>[] = []
    for (const { val, meta } of this.visibility.gather(cache.tag))
      if (val)
        formulas.push(
          (reader as Read<Tag_>).withTag(meta!)[val as Read['accu']]
        )
    this.listings.set(cache, formulas)
    return formulas
  }
  listCondFormulas(
    read: Read<Tag_>
  ): CondInfo<Member<Tag_> | 'All', Sheet<Tag_>> {
    let conds: CalcMeta<Tag_, COp>['conds'] = emptyConds
    for (const x of this.listFormulas(read))
      conds = merge(conds, this.compute(x).meta.conds)
    return conds
  }
}

class ListingCalculator<T extends Tag> extends BaseCalculator<T | undefined> {
  constructor(
    keys: TagMapKeys,
    nodes: FormulaIndex,
    defaultAccu: BaseCalculator['defaultAccu']
  ) {
    super(keys, nodes)
    this.defaultAccu = defaultAccu
  }

  override computeMeta(
    n: AnyNode,
    _val: number | string,
    _x: CalcOperands<T | undefined>,
    _br: CalcResult<number | string, T | undefined>[],
    tag: T | undefined
  ) {
    return n.op === 'tag' ? tag : undefined
  }
}

function mentionsName({ meta }: { meta: { mentionsName: boolean } }) {
  return meta.mentionsName
}

function named(
  tag: Tag | undefined,
  usedCats: number,
  bits: Record<string, number>
): boolean {
  return isNamedTag(tag) && !!(usedCats & bits['q']!)
}

/** A named value uses its query and is neither anonymous nor a misc constant. */
export function isNamedMeta<Tag_ extends Tag, COp>(
  meta: CalcMeta<Tag_, COp>
): boolean {
  return named(meta.tag, meta.usedCats, meta.categoryBits)
}
function isNamedTag(tag: Tag | undefined): boolean {
  return !!tag?.q && tag.q !== '_' && tag.qt !== 'misc'
}

function keyCount(value: object) {
  let size = 0
  for (const key in value) if (Object.hasOwn(value, key)) size++
  return size
}

function merge<T>(o: T, n: T): T {
  if (o === n || n === emptyConds) return o
  if (o === emptyConds) return n
  if (!o || !n || typeof o !== 'object' || typeof n !== 'object')
    throw new Error(`cannot merge ${o} and ${n}`)

  // Preserve the larger input's iteration order and share it unchanged
  // when the other input contributes no new conditions.
  const swap = keyCount(n) > keyCount(o)
  const base = (swap ? n : o) as Record<string, unknown>
  const extra = (swap ? o : n) as Record<string, unknown>
  let result: Record<string, unknown> | undefined
  for (const key in extra) {
    if (!Object.hasOwn(extra, key)) continue
    const old = base[key]
    const value = Object.hasOwn(base, key) ? merge(old, extra[key]) : extra[key]
    if (old !== value) {
      result ??= { ...base }
      result[key] = value
    }
  }
  return (result ?? base) as T
}
