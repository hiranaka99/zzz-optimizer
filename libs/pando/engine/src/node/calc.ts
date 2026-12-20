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
import { arithmetic, branching } from './formula'
import type { AnyNode, BaseRead, NumNode, ReRead, StrNode } from './type'

export type TagCache<M> = DedupTag<PreRead<M>>
export type PreRead<M> = Partial<
  Record<NonNullable<BaseRead['ex']>, CalcResult<number | string, M>>
> & { pre: CalcResult<number | string, M>[] }
const getV = <V, M>(n: CalcResult<V, M>[]) => extract(n, 'val')

export type CalcResult<V, M> = { val: V; meta: M }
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
    const keys = new TagMapKeys(rawKeys)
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
    return this._gather(this.cache.with(tag)).pre
  }

  compute(n: NumNode): CalcResult<number, M>
  compute(n: StrNode): CalcResult<string, M>
  compute(n: AnyNode): CalcResult<number | string, M>
  compute(n: AnyNode): CalcResult<number | string, M> {
    return this._compute(n, this.cache)
  }

  _gather(cache: TagCache<M>): PreRead<M> {
    if (cache.val) return cache.val
    const pre: PreRead<M>['pre'] = []
    for (const { tag, value: n } of this.nodes.entries(cache.id)) {
      if (n.op === 'reread') {
        for (const result of this._gather(cache.with(n.tag)).pre)
          pre.push(result)
      } else
        pre.push(this.markGathered(cache.tag, tag, n, this._compute(n, cache)))
    }
    return (cache.val = { pre })
  }

  _compute(n: StrNode, cache: TagCache<M>): CalcResult<string, M>
  _compute(n: NumNode, cache: TagCache<M>): CalcResult<number, M>
  _compute(n: AnyNode, cache: TagCache<M>): CalcResult<number | string, M>
  _compute(n: AnyNode, cache: TagCache<M>): CalcResult<number | string, M> {
    const finalize = (
      val: number | string,
      x: (CalcResult<number | string, M> | undefined)[],
      br: CalcResult<number | string, M>[],
      tag?: Tag
    ) => Object.freeze({ val, meta: this.computeMeta(n, val, x, br, tag) })

    const { op } = n
    switch (op) {
      case 'const':
        return finalize(n.ex, [], [])
      case 'sum':
      case 'prod':
      case 'min':
      case 'max':
      case 'sumfrac': {
        const x = n.x.map((n) => this._compute(n, cache))
        return finalize(arithmetic[op](getV(x)), x, [])
      }
      case 'thres':
      case 'match':
      case 'lookup': {
        const br = n.br.map((br) => this._compute(br, cache)),
          branchID = branching[op](getV(br), n.ex)
        const x = [...Array(n.x.length)]
        const result = (x[branchID] = this._compute(n.x[branchID]!, cache))
        return finalize(result.val, x, br)
      }
      case 'subscript': {
        const index = this._compute(n.br[0]!, cache)
        return finalize(n.ex[index.val]!, [], [index])
      }
      case 'vtag':
        return finalize(cache.tag[n.ex] ?? '', [], [])
      case 'tag': {
        const newCache = cache.with(n.tag)
        const result = this._compute(n.x[0]!, newCache)
        return finalize(result.val, [result], [], newCache.tag)
      }
      case 'dtag': {
        const tags = n.br.map((br) => this._compute(br, cache))
        const newCache = cache.with(
          Object.fromEntries(tags.map((tag, i) => [n.ex[i], tag.val]))
        )
        const result = this._compute(n.x[0]!, newCache)
        return finalize(result.val, [result], tags, newCache.tag)
      }
      case 'read': {
        const newCache = cache.with(n.tag)
        const computed = this._gather(newCache)
        const { pre } = computed
        const ex = n.ex ?? this.defaultAccu(newCache.tag) ?? 'unique'
        if (ex !== n.ex) n = { ...n, ex }

        if (computed[ex]) return computed[ex]
        if (isDebug('calc') && ex === 'unique' && pre.length !== 1)
          throw new Error(`Ill-form read for ${tagString(newCache.tag)}`)
        const val = arithmetic[ex](getV(pre) as number[])
        return (computed[ex] = finalize(val, pre, [], newCache.tag))
      }
      case 'custom': {
        const x = n.x.map((n) => this._compute(n, cache))
        return finalize(customOps[n.ex].calc(getV(x)), x, [])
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
    _x: (CalcResult<number | string, M> | undefined)[],
    _br: CalcResult<number | string, M>[],
    _tag: Tag | undefined
  ): M {
    return undefined as any
  }

  toDebug(): DebugCalculator {
    throw new Error('not implemented')
  }
}
