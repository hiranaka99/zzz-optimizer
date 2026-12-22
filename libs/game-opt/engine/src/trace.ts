import type {
  AnyNode,
  BaseRead,
  CalcOperands,
  CalcResult,
  TagCache,
} from '@genshin-optimizer/pando/engine'
import { Calculator as BaseCalculator } from '@genshin-optimizer/pando/engine'
import type { Tag } from './read'

/**
 * How a value came about: stats, the arithmetic between them and, as leaves,
 * the sheet entries that supplied something. Nothing is simplified, so entries
 * that give 0 are included. `statBreakdown` turns it into a list of sources.
 */
export type Trace = TraceStat | TraceSource | TraceMath | TraceConst

/** A stat that was read, and every entry that matched the read. */
export interface TraceStat {
  type: 'stat'
  val: number
  /** The complete tag of the stat, which `traceStat` accepts again. */
  tag: Tag
  /** How `terms` combine into `val`; `unique` stats have one term. */
  op: NonNullable<BaseRead['ex']>
  terms: Trace[]
}

/** An entry that supplies something to a stat, e.g. a buff on a sheet. */
export interface TraceSource {
  type: 'source'
  val: number
  /**
   * The member whose sheet, gear or settings supplied it, not the one who
   * receives it. Undefined if it belongs to no member, e.g. enemy settings.
   */
  member: string | undefined
  /** The entry as registered. `entry.tag.sheet` is the sheet it is on. */
  entry: { tag: Tag; value: AnyNode }
  /** What the entry's value was worked out from, e.g. the stat it scales on. */
  formula: Trace
}

/** Arithmetic in a stat's own formula, e.g. `base × (1 + bonus)`. */
export interface TraceMath {
  type: 'math'
  val: number
  op: 'sum' | 'prod' | 'min' | 'max' | 'sumfrac' | 'custom'
  terms: Trace[]
}

/** A fixed number in a formula. */
export interface TraceConst {
  type: 'const'
  val: number
}

/**
 * Evaluates the same nodes as the calculator it is made for, with the same
 * matching, and keeps where each contribution came from. It has a cache of its
 * own, so the real calculation neither pays for nor sees any of it.
 */
export class TraceCalculator extends BaseCalculator<Trace> {
  constructor(
    calc: BaseCalculator<any>,
    rules: {
      defaultAccu: (tag: Tag) => BaseRead['ex']
      gatherCache: <M>(cache: TagCache<M>) => TagCache<M>
      /** Whether entries on this sheet supply values, rather than collect them */
      isSourceSheet: (sheet: string) => boolean
    }
  ) {
    super(calc.cache.keys, calc.nodes)
    this.rules = rules
  }
  private readonly rules

  override defaultAccu(tag: Tag) {
    return this.rules.defaultAccu(tag)
  }
  protected override gatherCache(cache: TagCache<Trace>) {
    return this.rules.gatherCache(cache)
  }

  override markGathered(
    tag: Tag,
    entryTag: Tag,
    value: AnyNode,
    result: CalcResult<number | string, Trace>
  ): CalcResult<number | string, Trace> {
    const { sheet } = entryTag
    const formula = result.meta
    // A number entered directly where a stat's contributions meet, such as a
    // default stat, is where that contribution starts.
    if (formula.type !== 'const' && !(sheet && this.rules.isSourceSheet(sheet)))
      return result
    // What an entry only passes on from another sheet comes from that sheet.
    const from = formula.type === 'stat' ? formula.tag.sheet : undefined
    if (from && from !== sheet && this.rules.isSourceSheet(from)) return result
    const meta: TraceSource = {
      type: 'source',
      val: formula.val,
      member: tag.src ?? undefined,
      entry: { tag: entryTag, value },
      formula,
    }
    return { val: result.val, meta }
  }

  override computeMeta(
    n: AnyNode,
    value: number | string,
    x: CalcOperands<Trace>,
    _br: CalcResult<number | string, Trace>[],
    tag: Tag | undefined
  ): Trace {
    // Strings only choose branches and tags. They are never terms of a stat.
    const val = value as number
    if (!Array.isArray(x)) return x.meta // the chosen branch, or a tagged node
    const terms = x.map(({ meta }) => meta)
    switch (n.op) {
      case 'read':
        return { type: 'stat', val, tag: tag!, op: n.ex ?? 'unique', terms }
      case 'sum':
      case 'prod':
      case 'min':
      case 'max':
      case 'sumfrac':
      case 'custom':
        return { type: 'math', val, op: n.op, terms }
      default:
        return { type: 'const', val }
    }
  }
}

export type StatBreakdown = {
  /** The stat's value. */
  val: number
  /** What `terms` add up to, before `limits` apply. */
  total: number
  /**
   * What adds up to the stat, without anything that gives 0. Usually sources.
   * A part that is not a plain sum, e.g. `base × (1 + bonus)`, stays whole. Of
   * the highest or lowest of several values, only the one that applies counts.
   * Sources that belong to no member come first, so that what is entered on the
   * enemy is apart from the debuffs of members.
   */
  terms: Trace[]
  /** The limits that changed the value, in the order they apply. */
  limits: { op: 'min' | 'max'; val: number }[]
}

/** Reads a trace as a sum of sources, held within limits such as a cap. */
export function statBreakdown(trace: Trace): StatBreakdown {
  const limits: StatBreakdown['limits'] = []
  let sum = trace
  for (;;) {
    const limit = limitOf(sum)
    // The outermost limit comes first here, but applies last.
    if (limit && limit.of.val !== sum.val) limits.unshift(limit.by)
    const inner = limit?.of ?? onlyTerm(sum) ?? decidingTerm(sum)
    if (!inner) break
    sum = inner
  }
  const terms = sumTerms(sum)
  return {
    val: trace.val,
    total: sum.val,
    terms: [
      ...terms.filter(isMemberless),
      ...terms.filter((term) => !isMemberless(term)),
    ],
    limits,
  }
}

function isMemberless(trace: Trace) {
  return trace.type === 'source' && !trace.member
}

/** The one term a trace passes on unchanged, if it does nothing else. */
function onlyTerm(trace: Trace): Trace | undefined {
  if (trace.type !== 'stat' && trace.type !== 'math') return undefined
  return trace.op !== 'custom' && trace.terms.length === 1
    ? trace.terms[0]
    : undefined
}

/** The term that a highest or lowest of several values takes its value from. */
function decidingTerm(trace: Trace): Trace | undefined {
  if (trace.type !== 'stat' && trace.type !== 'math') return undefined
  if (trace.op !== 'min' && trace.op !== 'max') return undefined
  if (limitOf(trace)) return undefined
  return trace.terms.find(({ val }) => val === trace.val)
}

/** A value held within a fixed number, e.g. the `min(CRIT Rate, 100%)` cap. */
function limitOf(trace: Trace) {
  if (trace.type !== 'math' || (trace.op !== 'min' && trace.op !== 'max'))
    return undefined
  const [of, ...others] = trace.terms.filter(({ type }) => type !== 'const')
  const [by, ...otherLimits] = trace.terms.filter(
    ({ type }) => type === 'const'
  )
  if (!of || !by || others.length || otherLimits.length) return undefined
  return { of, by: { op: trace.op, val: by.val } }
}

function sumTerms(trace: Trace): Trace[] {
  const only = onlyTerm(trace) ?? decidingTerm(trace)
  if (only) return sumTerms(only)
  const isSum = trace.type === 'stat' || trace.type === 'math'
  if (isSum && trace.op === 'sum') return trace.terms.flatMap(sumTerms)
  return trace.val ? [trace] : []
}

/** The parts of a stat worked out as `base × (1 + percent) + flat`. */
export type StatParts = {
  /** The stat that `flat` and `percent` were added to. See `statParts`. */
  stat: TraceStat
  base: TraceStat
  percent: TraceStat
  /** Everything added after the percentage, without anything that gives 0. */
  flat: { val: number; terms: Trace[] }
}

/**
 * Splits a stat with percentage and flat bonuses into its parts, or returns
 * undefined if it isn't worked out that way. `base` can have parts of its own,
 * e.g. the initial stat that in-combat bonuses apply to. A stat that adds
 * nothing to its base has the parts of that base.
 */
export function statParts(stat: TraceStat): StatParts | undefined {
  const { terms, limits } = statBreakdown(stat)
  if (limits.length) return undefined
  const scaled = terms.map(scaledBase)
  const at = scaled.findIndex((x) => x)
  const found = scaled[at]
  if (!found || scaled.some((x, i) => x && i !== at)) return undefined
  const { base, percent } = found
  const flat = terms.filter((_, i) => i !== at)
  if (!flat.length && !statBreakdown(percent).terms.length) {
    const inner = statParts(base)
    if (inner) return inner
  }
  const val = flat.reduce((total, term) => total + term.val, 0)
  return { stat, base, percent, flat: { val, terms: flat } }
}

/** The stats of `base × (1 + percent)`. */
function scaledBase(trace: Trace) {
  if (trace.type !== 'math' || trace.op !== 'prod') return undefined
  const [base, factor, ...others] = trace.terms
  if (base?.type !== 'stat' || factor?.type !== 'math' || others.length)
    return undefined
  const [one, percent, ...more] = factor.terms
  if (factor.op !== 'sum' || more.length || percent?.type !== 'stat')
    return undefined
  return one?.type === 'const' && one.val === 1 ? { base, percent } : undefined
}

/**
 * The stats that something is worked out from, e.g. the one a buff scales on.
 * Leaves out stats that are 0. A stat that `isShown` rejects, such as one that
 * only passes a buff on, is replaced by the stats it comes from.
 */
export function statsIn(
  trace: Trace,
  isShown: (tag: Tag) => boolean
): TraceStat[] {
  const seen = new Set<Trace>()
  const stats: TraceStat[] = []
  function visit(trace: Trace) {
    if (seen.has(trace)) return
    seen.add(trace)
    if (trace.type === 'source') visit(trace.formula)
    else if (trace.type === 'stat' && isShown(trace.tag)) {
      if (trace.val) stats.push(trace)
    } else if (trace.type !== 'const') trace.terms.forEach(visit)
  }
  visit(trace)
  return stats
}
