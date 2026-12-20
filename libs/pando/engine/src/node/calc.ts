import type { DebugCalculator } from '../debug'
import type { DedupTag, RawTagMapKeys, RawTagMapValues, Tag } from '../tag'
import {
  DedupTags,
  mergeTagMapValues,
  TagMapKeys,
  TagMapSubsetValues,
} from '../tag'
import {
  assertUnreachable,
  customOps,
  extract,
  isDebug,
  tagString,
} from '../util'
import type { arithmetic } from './formula'
import type { AnyNode, BaseRead, NumNode, ReRead, StrNode } from './type'

export type TagCache<M> = DedupTag<PreRead<M>>
export type PreRead<M> = Partial<
  Record<NonNullable<BaseRead['ex']>, CalcResult<number | string, M>>
> & { pre: CalcResult<number | string, M>[] }
export type CalcResult<V, M> = { val: V; meta: M }
type Result<M> = CalcResult<number | string, M>
export type CalcOperands<M> = Result<M> | Result<M>[]
const empty = Object.freeze([]) as never[]

// Accumulate the results needed by computeMeta directly, preserving reduction
// order, empty identities, NaN and signed zero.
function accumulate<M>(op: keyof typeof arithmetic, results: Result<M>[]) {
  if (op === 'unique') return results[0]?.val
  const x = results as CalcResult<number, M>[]
  let value: number
  switch (op) {
    case 'sum':
      value = 0
      for (const arg of x) value += arg.val
      return value
    case 'prod':
      value = 1
      for (const arg of x) value *= arg.val
      return value
    case 'min':
      value = Number.POSITIVE_INFINITY
      for (const arg of x) value = Math.min(value, arg.val)
      return value
    case 'max':
      value = Number.NEGATIVE_INFINITY
      for (const arg of x) value = Math.max(value, arg.val)
      return value
    case 'sumfrac':
      return x[0]!.val / (x[0]!.val + x[1]!.val)
  }
}
type Catalog = RawTagMapValues<AnyNode | ReRead>
const catalogs = new WeakMap<Catalog, TagMapSubsetValues<AnyNode | ReRead>>()

function catalogIndex(tagLen: number, catalog: Catalog) {
  let base = catalogs.get(catalog)
  if (!base) {
    base = new TagMapSubsetValues(tagLen, catalog)
    catalogs.set(catalog, base)
  }
  return base
}

export class Calculator<M = any> {
  nodes: TagMapSubsetValues<AnyNode | ReRead>
  cache: DedupTag<PreRead<M>>
  calc: DedupTag<this>

  /** Reuse an immutable catalog, including already indexed lazy sheets. */
  constructor(
    rawKeys: RawTagMapKeys,
    catalog: Catalog | TagMapSubsetValues<AnyNode | ReRead> = {},
    ...extras: Catalog[]
  ) {
    const keys = TagMapKeys.forSnapshot(rawKeys)
    const base =
      catalog instanceof TagMapSubsetValues
        ? catalog
        : catalogIndex(keys.tagLen, catalog)
    this.nodes = extras.length
      ? new TagMapSubsetValues(keys.tagLen, mergeTagMapValues(extras), base)
      : base
    this.cache = new DedupTags(keys).at({})
    this.calc = new DedupTags(keys).at({})
    this.calc.val = this
  }
  withTag(tag: Tag): this {
    const calc = this.calc.with(tag)
    if (calc.val) return calc.val
    const tagged: this = Object.assign(
      Object.create(Object.getPrototypeOf(this)),
      this
    )
    tagged.cache = this.cache.with(tag)
    tagged.calc = calc
    return (calc.val = tagged)
  }

  gather<V extends number | string = number | string>(
    tag: Tag
  ): CalcResult<V, M>[]
  gather(tag: Tag): CalcResult<number | string, M>[] {
    return this._gather(this.gatherCache(this.cache.with(tag))).pre
  }

  compute(n: NumNode): CalcResult<number, M>
  compute(n: StrNode): CalcResult<string, M>
  compute(n: AnyNode): CalcResult<number | string, M>
  compute(n: AnyNode): CalcResult<number | string, M> {
    return this._compute(n, this.cache)
  }

  /** Specializations may remove qualifiers that cannot affect a read. */
  protected gatherCache(cache: TagCache<M>): TagCache<M> {
    return cache
  }

  _gather(cache: TagCache<M>): PreRead<M> {
    if (cache.val) return cache.val
    const pre: PreRead<M>['pre'] = []
    for (const { tag, value: n } of this.nodes.entries(cache.id)) {
      if (n.op === 'reread') {
        for (const result of this._gather(this.gatherCache(cache.with(n.tag)))
          .pre)
          pre.push(result)
      } else
        pre.push(this.markGathered(cache.tag, tag, n, this._compute(n, cache)))
    }
    return (cache.val = { pre })
  }

  private result(
    n: AnyNode,
    val: number | string,
    x: CalcOperands<M> = empty,
    br: Result<M>[] = empty,
    tag?: Tag
  ): Result<M> {
    const result = { val, meta: this.computeMeta(n, val, x, br, tag) }
    return isDebug('calc') ? Object.freeze(result) : result
  }

  private operands(nodes: AnyNode[], cache: TagCache<M>) {
    const args: Result<M>[] = []
    for (const node of nodes) args.push(this._compute(node, cache))
    return args
  }

  _compute(n: StrNode, cache: TagCache<M>): CalcResult<string, M>
  _compute(n: NumNode, cache: TagCache<M>): CalcResult<number, M>
  _compute(n: AnyNode, cache: TagCache<M>): CalcResult<number | string, M>
  _compute(n: AnyNode, cache: TagCache<M>): CalcResult<number | string, M> {
    const { op } = n
    switch (op) {
      case 'const':
        return this.result(n, n.ex)
      case 'sum':
      case 'prod':
      case 'min':
      case 'max':
      case 'sumfrac': {
        const x = this.operands(n.x, cache)
        return this.result(n, accumulate(op, x)!, x)
      }
      case 'thres':
      case 'match':
      case 'lookup': {
        const br = this.operands(n.br, cache)
        const first = br[0]!.val
        const branchID =
          op === 'lookup'
            ? (n.ex[first] ?? 0)
            : op === 'match'
              ? Number(first !== br[1]!.val)
              : Number(!(first >= br[1]!.val))
        const result = this._compute(n.x[branchID]!, cache)
        return this.result(n, result.val, result, br)
      }
      case 'subscript': {
        const index = this._compute(n.br[0]!, cache)
        return this.result(n, n.ex[index.val]!, empty, [index])
      }
      case 'vtag':
        return this.result(n, cache.tag[n.ex] ?? '')
      case 'tag': {
        const newCache = cache.with(n.tag)
        const result = this._compute(n.x[0]!, newCache)
        return this.result(n, result.val, result, empty, newCache.tag)
      }
      case 'dtag': {
        const tags = this.operands(n.br, cache)
        const override: Tag = {}
        for (let i = 0; i < tags.length; i++)
          override[n.ex[i]!] = tags[i]!.val as string
        const newCache = cache.with(override)
        const result = this._compute(n.x[0]!, newCache)
        return this.result(n, result.val, result, tags, newCache.tag)
      }
      case 'read': {
        const newCache = this.gatherCache(cache.with(n.tag))
        const computed = this._gather(newCache)
        const { pre } = computed
        const ex = n.ex ?? this.defaultAccu(newCache.tag) ?? 'unique'
        if (computed[ex]) return computed[ex]
        if (ex !== n.ex) n = { ...n, ex }
        if (isDebug('calc') && ex === 'unique' && pre.length !== 1)
          throw new Error(`Ill-form read for ${tagString(newCache.tag)}`)
        const val = accumulate(ex, pre)!
        return (computed[ex] = this.result(n, val, pre, empty, newCache.tag))
      }
      case 'custom': {
        const x = this.operands(n.x, cache)
        return this.result(n, customOps[n.ex].calc(extract(x, 'val')), x)
      }
      default:
        assertUnreachable(op)
    }
  }

  defaultAccu(_tag: Tag): BaseRead['ex'] {
    return
  }
  markGathered(
    _tag: Tag,
    _entryTag: Tag,
    _n: AnyNode | undefined,
    result: CalcResult<number | string, M>
  ): CalcResult<number | string, M> {
    return result
  }
  computeMeta(
    _n: AnyNode,
    _value: number | string,
    _x: CalcOperands<M>,
    _br: CalcResult<number | string, M>[],
    _tag: Tag | undefined
  ): M {
    return undefined as any
  }

  toDebug(): DebugCalculator {
    throw new Error('not implemented')
  }
}
