import { assertUnreachable } from '@genshin-optimizer/common/util'
import type { AnyNode, CalcResult } from '@genshin-optimizer/pando/engine'
import {
  Calculator as BaseCalculator,
  calculation,
} from '@genshin-optimizer/pando/engine'
import type { Member, Read, Sheet, Tag } from './read'
import { reader } from './read'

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
export interface CalcMeta<Tag_ extends Tag, COp> extends Info<Tag_> {
  tag?: Tag_
  op: MetaOp | COp
  ops: CalcResult<number, CalcMeta<Tag_, COp>>[]
}
interface Info<Tag_ extends Tag> {
  usedCats: Set<keyof Tag_>
  conds: CondInfo<Member<Tag_> | 'All', Sheet<Tag_>>
}

const { arithmetic } = calculation

export class Calculator<
  Tag_ extends Tag = Tag,
  COp extends string = string, // values of supported `Custom['ex']` if any
> extends BaseCalculator<CalcMeta<Tag_, COp>> {
  override computeMeta(
    { op, ex, tag: nTag }: AnyNode,
    val: number | string,
    _x: (CalcResult<number | string, CalcMeta<Tag_, COp>> | undefined)[],
    br: CalcResult<number | string, CalcMeta<Tag_, COp>>[],
    tag: Tag_ | undefined
  ): CalcMeta<Tag_, COp> {
    let x = _x.filter((x) => !!x) as CalcResult<number, CalcMeta<Tag_, COp>>[]
    const info = extractInfo(x, br)
    // A value named inline, e.g. `tag(sum(...), { q })`
    const namedInline = op === 'tag' && !!(nTag as Partial<Tag_> | undefined)?.q
    // A read of a named value, or a value named inline, keeps its own name
    // when it collapses onto its only operand, instead of taking the operand's
    const keepsOuterName = (op === 'read' || namedInline) && isNamedTag(tag)

    function finalize(meta: CalcMeta<Tag_, COp>): CalcMeta<Tag_, COp> {
      if (tag && (!meta.tag || (keepsOuterName && meta.tag !== tag)))
        meta = { ...meta, tag }
      return Object.freeze(meta)
    }

    function newMeta(
      op: MetaOp | COp,
      ops: CalcResult<number, CalcMeta<Tag_, COp>>[]
    ): CalcMeta<Tag_, COp> {
      return finalize({ op, ops, ...info })
    }
    function wrap(
      result: CalcResult<number | string, CalcMeta<Tag_, COp>>,
      extraCats?: (keyof Tag_)[]
    ): CalcMeta<Tag_, COp> {
      let { meta } = result
      if (showsNamedOperand(meta))
        meta = newMeta('sum', [
          result as CalcResult<number, CalcMeta<Tag_, COp>>,
        ])
      else if (meta.conds !== info.conds) meta = { ...meta, ...info }
      if (extraCats?.some((c) => !meta.usedCats.has(c)))
        meta = { ...meta, usedCats: new Set([...meta.usedCats, ...extraCats]) }
      return finalize(meta)
    }
    /**
     * Whether a named value that collapses onto a named operand shows that
     * operand as its formula, where taking the operand over would hide it:
     * - a value named inline over one of its named parts, e.g. a DMG
     *   Multiplier that is only its Base when its Growth term is 0
     * - a read that is another entity's named constant as is, e.g. a factor
     *   that is an enemy stat, which would otherwise leave a bare number
     */
    function showsNamedOperand(meta: CalcMeta<Tag_, COp>): boolean {
      if (!keepsOuterName || !isNamedMeta(meta) || meta.tag === tag)
        return false
      return namedInline || (meta.op === 'const' && meta.tag!.et !== tag!.et)
    }

    if (op === 'read' && tag?.qt === 'cond') {
      const { src, dst, sheet, q } = tag
      if (src && sheet && q)
        info.conds = merge(info.conds, {
          [dst ?? 'All']: { [src]: { [sheet!]: { [q!]: val } } },
        })
    }
    if (op === 'read' && !x.length && nTag)
      // A read that gathers nothing is still identified by its own tag
      info.usedCats = new Set(
        Object.entries(nTag)
          .filter(([_, v]) => v != null)
          .map(([k]) => k as keyof Tag_)
      )
    if (op === 'read' && ex !== 'unique') [op, ex] = [ex, undefined]
    switch (op) {
      case 'sum':
      case 'prod':
      case 'min':
      case 'max':
      case 'sumfrac':
        if (x.length > 1) {
          const empty = arithmetic[op]([])
          x = x.filter(
            (x) => x.val !== empty || keepsIdentity(op, val as number, x.meta)
          )
        }
        if (x.length === 1) return wrap(x[0])
        return newMeta(x.length ? op : 'const', x)
      case 'const':
      case 'subscript':
        return newMeta('const', [])
      case 'vtag':
        info.usedCats = new Set([ex])
        return newMeta('const', [])
      case 'match':
      case 'thres':
      case 'lookup':
      case 'read':
        return wrap(x[0])
      case 'tag':
        return wrap(x[0], Object.keys(nTag!))
      case 'dtag':
        return wrap(x[0], ex)
      case 'custom':
        return newMeta(ex, x) // This is the only usage of `COp`
      default:
        assertUnreachable(op)
    }
  }
  override markGathered(
    _tag: Tag_,
    entryTag: Tag_,
    _n: AnyNode,
    result: CalcResult<string | number, CalcMeta<Tag_, COp>>
  ): CalcResult<string | number, CalcMeta<Tag_, COp>> {
    const { val, meta } = result
    let usedCats = meta.usedCats
    for (const key in entryTag) {
      if (!Object.hasOwn(entryTag, key) || usedCats.has(key)) continue
      if (usedCats === meta.usedCats) usedCats = new Set(usedCats)
      usedCats.add(key)
    }
    return usedCats === meta.usedCats
      ? result
      : { val, meta: Object.freeze({ ...meta, usedCats }) }
  }

  listFormulas(read: Read<Tag_>): Read<Tag_>[] {
    return this.gather(read.tag)
      .filter((x) => x.val)
      .map(
        ({ val, meta }) =>
          (reader as Read<Tag_>).withTag(meta.tag!)[val as Read['accu']]
      )
  }
  listCondFormulas(
    read: Read<Tag_>
  ): CondInfo<Member<Tag_> | 'All', Sheet<Tag_>> {
    return this.listFormulas(read)
      .map((x) => this.compute(x).meta.conds)
      .reduce(merge, {})
  }
}

function extractInfo<Tag_ extends Tag, COp>(
  x: CalcResult<any, CalcMeta<Tag_, COp>>[],
  br: CalcResult<any, CalcMeta<Tag_, COp>>[]
): Info<Tag_> {
  const metas = [...x.map((x) => x.meta), ...br.map((br) => br.meta)]
  let conds: Info<Tag_>['conds'] = {}
  let usedCats: Info<Tag_>['usedCats'] = new Set()
  for (const meta of metas) {
    conds = merge(conds, meta.conds)
    meta.usedCats.forEach((c) => usedCats.add(c))
  }
  const catLen = usedCats.size
  usedCats = metas.find((m) => m.usedCats.size === catLen)?.usedCats ?? usedCats
  return { usedCats, conds }
}
/**
 * Whether a value carries a name a formula can display: a tag with a `q` that
 * was used to compute it. Anonymous constants are unnamed: the `_` query (see
 * `usedQ`), and misc constants such as `percent(1)` (`qt: 'misc'`).
 */
export function isNamedMeta<Tag_ extends Tag, COp>(
  meta: CalcMeta<Tag_, COp>
): boolean {
  return isNamedTag(meta.tag) && meta.usedCats.has('q')
}
function isNamedTag(tag: Tag | undefined): boolean {
  return !!tag?.q && tag.q !== '_' && tag.qt !== 'misc'
}
function mentionsName<Tag_ extends Tag, COp>(
  meta: CalcMeta<Tag_, COp>
): boolean {
  return isNamedMeta(meta) || meta.ops.some(({ meta }) => mentionsName(meta))
}
/**
 * Whether an operand equal to `op`'s identity stays in the formula: a named
 * factor of a product that equals 1, or a term that names why a sum is 1
 * (within rounding)
 */
function keepsIdentity<Tag_ extends Tag, COp>(
  op: 'sum' | 'prod' | 'min' | 'max' | 'sumfrac',
  val: number,
  meta: CalcMeta<Tag_, COp>
): boolean {
  if (op === 'prod') return isNamedMeta(meta)
  if (op === 'sum') return Math.abs(val - 1) < 1e-6 && mentionsName(meta)
  return false
}
function merge<T extends object>(o: T, n: any): T {
  if (o === n) return o
  if (typeof o !== 'object') throw new Error(`cannot merge ${o} and ${n}`)
  if (Object.keys(n).length > Object.keys(o).length) [o, n] = [n, o] as any
  if (!Object.keys(n).length) return o

  let dirty = false
  const result = { ...(o as any) }
  for (const [k, v] of Object.entries(n)) {
    const oldV = result[k]
    const newV = k in result ? merge(oldV, v as any) : v
    if (oldV !== newV) {
      result[k] = newV
      dirty = true
    }
  }
  return Object.freeze(dirty ? result : o)
}
