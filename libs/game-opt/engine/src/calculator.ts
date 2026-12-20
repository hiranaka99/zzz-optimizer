import { assertUnreachable } from '@genshin-optimizer/common/util'
import type {
  AnyNode,
  CalcOperands,
  CalcResult,
  TagCache,
} from '@genshin-optimizer/pando/engine'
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
export interface CalcMeta<Tag_ extends Tag, COp> {
  tag?: Tag_ | undefined
  op: MetaOp | COp
  ops: CalcResult<number, CalcMeta<Tag_, COp>>[]
  usedCats: number
  categoryBits: Readonly<Record<string, number>>
  mentionsName: boolean
  conds: CondInfo<Member<Tag_> | 'All', Sheet<Tag_>>
}

const emptyConds = Object.freeze({})
const emptyOps = Object.freeze([]) as never[]
const { arithmetic } = calculation

// A category needs only one bit here, regardless of how many values it can
// take in the tag store. Tagged views share the calculator's bit assignments.
function categoryBits(data: object) {
  const keys = Object.keys(data)
  if (keys.length > 32)
    throw new Error('Calculator supports up to 32 tag categories')
  return Object.fromEntries(keys.map((key, i) => [key, 1 << i]))
}

function mask(bits: Record<string, number>, tag: Tag, skipNull = false) {
  let used = 0
  for (const key in tag)
    if (Object.hasOwn(tag, key) && (!skipNull || tag[key] != null))
      used |= bits[key]!
  return used
}

export class Calculator<
  Tag_ extends Tag = Tag,
  COp extends string = string, // values of supported Custom['ex'] if any
> extends BaseCalculator<CalcMeta<Tag_, COp>> {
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
    let conds: CalcMeta<Tag_, COp>['conds'] = single?.meta.conds ?? emptyConds
    for (const { meta } of ops) {
      usedCats |= meta.usedCats
      conds = merge(conds, meta.conds)
    }
    for (const { meta } of br) {
      usedCats |= meta.usedCats
      conds = merge(conds, meta.conds)
    }

    if (n.op === 'read') {
      if (!ops.length) usedCats = mask(bits, n.tag, true)
      if (tag?.qt === 'cond') {
        const { src, dst, sheet, q } = tag
        if (src && sheet && q)
          conds = merge(conds, {
            [dst ?? 'All']: { [src]: { [sheet]: { [q]: val } } },
          } as CalcMeta<Tag_, COp>['conds'])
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
        if (meta.conds !== emptyConds && meta.conds === conds)
          usedCats = meta.usedCats
        if (n.op === 'tag') usedCats |= mask(bits, n.tag)
        if (n.op === 'dtag') for (const key of n.ex) usedCats |= bits[key]!
        if (
          tag === meta.tag &&
          usedCats === meta.usedCats &&
          conds === meta.conds
        )
          return meta
        return {
          ...meta,
          tag,
          usedCats,
          conds,
          mentionsName: meta.mentionsName || named(tag, usedCats, bits),
        }
      }
      if (n.op === 'tag') usedCats |= mask(bits, n.tag)
    }

    return {
      op: displayOp,
      ops,
      tag,
      usedCats,
      categoryBits: bits,
      conds,
      mentionsName: named(tag, usedCats, bits) || ops.some(mentionsName),
    }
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
      meta: {
        ...meta,
        usedCats,
        mentionsName: meta.mentionsName || named(meta.tag, usedCats, this.bits),
      },
    }
  }

  private listings = new WeakMap<TagCache<CalcMeta<Tag_, COp>>, Read<Tag_>[]>()

  listFormulas(read: Read<Tag_>): Read<Tag_>[] {
    const cache = this.cache.with(read.tag)
    const cached = this.listings.get(cache)
    if (cached) return cached
    const formulas: Read<Tag_>[] = []
    for (const { val, meta } of this._gather(cache).pre)
      if (val)
        formulas.push(
          (reader as Read<Tag_>).withTag(meta.tag!)[val as Read['accu']]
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
