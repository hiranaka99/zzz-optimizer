import type { AnyNode, NumNode, OP as TaggedOP } from '../node'
import {
  calculation,
  constant,
  mapBottomUp,
  max,
  min,
  read,
  sum,
  traverse,
} from '../node'
import type { Monotonicity, Range } from '../util'
import { assertUnreachable, customOps, isDebug } from '../util'
import { computeNodeRanges, RangePlan, type TableScans } from './ranges'
import { simplify } from './simplify'

const { branching } = calculation

type OP = Exclude<TaggedOP, 'tag' | 'dtag' | 'vtag'>

// The downside of this is that object literal will not work if `ID` is not `number`, you need to cast it
export type Candidate<ID = number> = { id: ID } & Record<string, number>

type CndRanges = Record<string, Range>[]
type NodeRanges = Map<AnyNode<OP>, Range>
type Monotonicities = Map<string, Monotonicity>

/** Within one search, slots are immutable and ranks and topN are fixed.
 * Reusing a smaller list requires matching the full dominance proof. */
export type PruneCache<ID> = WeakMap<
  Candidate<ID>[],
  {
    ranges: Record<string, Range>
    monotonicities?: Monotonicities
    reduced?: { signature: string; kept: Candidate<ID>[] }
    affine?: Map<string, Candidate<ID>[]>
  }
>

type PruneResult<I extends OP, ID> = {
  nodes: NumNode<I>[]
  minimum: number[]
  candidates: Candidate<ID>[][]

  cndRanges: CndRanges
  monotonicities: Monotonicities
}

/**
 * Reduce the complexity of the optimization problem
 *
 *     maximize constraints[0]
 *     s.t. constraints[0..minimum.length] >= minimum
 *
 * returning a new optimization with the same `topN` builds
 * @param nodes
 *    A set of nodes used for minimum constraints, objective function, and other calculations.
 *    The nodes must be in the order [minConstraints, other calc], and `minConstraint[0]` is
 *    the obj function.
 * @param candidates Candidates used to construct the builds. Keys in `candidates` except 'id' may be removed in the results.
 * @param dynTagCat Tag category used by `compile` in the actual computation
 * @param minimum Minimum values for min constraint nodes.
 * @param topN The number of top builds to keep.
 * @param ranks Original per-slot candidate order when equal scores must keep earlier builds.
 * @param preserveArithmetic Keep the arithmetic order already chosen for every partition.
 * @param reuse Worker-local cache, split ranges or original ranges before group pruning.
 * @returns
 *    A new values for `nodes`, `candidates`, and `minimum`. The returned values are incompatible
 *    with the passed-in arguments (DO NOT mix them). Candidates may also change, so all related
 *    computation needs to pass in to `nodes` as well, else they'll become unusable. `minConstraints`
 *    in `nodes` may be removed, excepts for `minConstraints[0]` if the constraint is always satisfied.
 */
export function prune<I extends OP, ID>(
  nodes: NumNode<I>[],
  candidates: Candidate<ID>[][],
  dynTagCat: string,
  minimum: number[],
  topN: number,
  ranks?: ReadonlyMap<ID, number>[],
  preserveArithmetic = false,
  reuse?: {
    cache: PruneCache<ID>
    keepKeys?: boolean
    preserveSlots?: readonly number[] | undefined
    ranges?: CndRanges | undefined
    originalRanges?: CndRanges | undefined
  }
): PruneResult<I, ID> {
  // The live cutoff must not turn a varying multiplier into a constant
  // before affine columns have been chosen. That can change the last bit
  // of a score, depending on which worker finished a previous group first.
  const deferCutoff =
    !preserveArithmetic && reuse && minimum[0] > Number.NEGATIVE_INFINITY
  const state = new State(
    nodes,
    deferCutoff ? [Number.NEGATIVE_INFINITY, ...minimum.slice(1)] : minimum,
    candidates,
    dynTagCat
  )
  const cache: PruneCache<ID> = reuse?.cache ?? new WeakMap()
  if (candidates.some((slot) => !slot.length)) return state.reject()
  if (reuse?.originalRanges && !preserveArithmetic) {
    // A formerly varying read may now be fixed. Apply the same per-slot
    // multipliers as the unpruned group before folding that read to a scalar.
    state.cndRanges = reuse.originalRanges
    pruneBranches(state)
    reaffine(state, !!reuse.keepKeys, reuse.cache)
  }
  if (reuse && state.candidates === candidates)
    state.cndRanges =
      reuse.ranges ??
      candidates.map(
        (slot) => cache.get(slot)?.ranges ?? computeCndRanges(slot)
      )
  while (state.progress) {
    state.progress = false
    if (state.infeasible()) return state.reject()
    pruneBranches(state)
    if (!pruneRange(state, 1)) return state
    if (!preserveArithmetic) reaffine(state, !!reuse?.keepKeys, reuse?.cache)
    pruneBottom(state, topN, ranks, cache, reuse?.preserveSlots)
  }
  if (!preserveArithmetic) state.simplify()
  if (deferCutoff) {
    state.minimum[0] = minimum[0]
    pruneRange(state, 1)
  }
  return state
}

export class State<I extends OP, ID> implements PruneResult<I, ID> {
  #nodes: NumNode<I>[]
  minimum: number[]
  #candidates: Candidate<ID>[][]
  cat: string

  progress = true
  #cndRanges: CndRanges | undefined
  #nodeRanges: NodeRanges | undefined
  #monotonicities: Monotonicities | undefined

  constructor(
    nodes: NumNode<I>[],
    minimum: number[],
    candidates: Candidate<ID>[][],
    cat: string,
    readonly tables: TableScans = new Map()
  ) {
    this.#nodes = nodes
    this.minimum = minimum
    this.#candidates = candidates
    this.cat = cat
  }

  infeasible() {
    const ranges = this.nodeRanges
    return this.minimum.some((m, i) => ranges.get(this.nodes[i])!.max < m)
  }

  reject() {
    this.candidates = this.candidates.map(() => [])
    this.progress = false
    return this
  }

  get nodes(): NumNode<I>[] {
    return this.#nodes
  }
  set nodes(nodes: NumNode<I>[]) {
    if (this.#nodes === nodes) return
    this.progress = true
    this.#nodes = nodes
    this.#nodeRanges = this.#monotonicities = undefined
  }
  /** Equivalent roots keep the same read monotonicities for work splitting. */
  simplify() {
    this.#nodes = simplify(this.#nodes)
    this.#nodeRanges = undefined
  }

  get candidates(): Candidate<ID>[][] {
    return this.#candidates
  }
  set candidates(candidates: Candidate<ID>[][]) {
    if (this.candidates === candidates) return
    this.progress = true
    this.#candidates = candidates
    this.#cndRanges = this.#nodeRanges = this.#monotonicities = undefined
  }

  get cndRanges(): CndRanges {
    return (this.#cndRanges ??= this.candidates.map(computeCndRanges))
  }
  set cndRanges(cndRanges: CndRanges) {
    this.#cndRanges = cndRanges
    this.#nodeRanges = this.#monotonicities = undefined
  }
  get nodeRanges(): NodeRanges {
    return (this.#nodeRanges ??= computeNodeRanges(
      this.nodes,
      this.cat,
      this.cndRanges,
      this.tables
    ))
  }
  get monotonicities(): Monotonicities {
    return (this.#monotonicities ??= getMonotonicities(
      this.nodes.slice(0, this.minimum.length),
      this.cat,
      this.nodeRanges
    ))
  }
}

/** Remove branches that are never chosen */
export function pruneBranches<ID>(state: State<OP, ID>) {
  const { nodes, nodeRanges } = state
  const result = mapBottomUp(nodes, (n, o) => {
    const r = nodeRanges.get(o)!
    if (r.min === r.max) return o.op === 'const' ? n : constant(r.min)
    switch (o.op) {
      case 'thres': {
        const [value, threshold] = o.br.map((n) => nodeRanges.get(n)!)
        if (value.min >= threshold.max) return n.x[0]
        if (value.max < threshold.min) return n.x[1]
        break
      }
      case 'min': {
        if (Number.isNaN(r.max)) break
        const x = n.x.filter((_, i) => nodeRanges.get(o.x[i])!.min <= r.max)
        if (x.length === 1) return x[0]
        if (x.length !== n.x.length) return min(...(x as any)) as NumNode<OP>
        break
      }
      case 'max': {
        if (Number.isNaN(r.min)) break
        const x = n.x.filter((_, i) => nodeRanges.get(o.x[i])!.max >= r.min)
        if (x.length === 1) return x[0]
        if (x.length !== n.x.length) return max(...(x as any)) as NumNode<OP>
        break
      }
      case 'match':
      case 'lookup':
        if (n.br.every((n) => n.op === 'const')) {
          const br = n.br.map((n) => n.ex)
          return n.x[branching[o.op](br, o.ex)]
        }
        break
      case 'subscript':
        if (n.br[0].op === 'const') return constant(n.ex[n.br[0].ex])
        break
    }
    return n
  })
  state.nodes = result
}

/**
 * - Remove candidates that do not meet the `minimum` requirements in any builds
 * - Remove top-level nodes whose `minimum` requirements are met by every build
 */
export function pruneRange<ID>(state: State<OP, ID>, numReq: number) {
  if (state.candidates.some((slot) => !slot.length) || state.infeasible()) {
    state.reject()
    return false
  }
  const { nodeRanges, minimum: oldMin, cat } = state
  const candidates = [...state.candidates]
  const cndRanges = [...state.cndRanges]

  const nodes: NumNode<OP>[] = []
  const minimum: number[] = []
  const active: NumNode<OP>[] = []
  const limits: number[] = []
  state.nodes.forEach((n, i) => {
    if (i < oldMin.length) {
      if (oldMin[i] <= nodeRanges.get(n)!.min) {
        if (i >= numReq) return
      } else {
        active.push(n)
        limits.push(oldMin[i])
      }
      minimum.push(oldMin[i])
    }
    nodes.push(n)
  })
  if (minimum.length !== oldMin.length) {
    state.nodes = nodes
    state.minimum = minimum
  }

  if (!active.length) return true
  const plan = new RangePlan(active, cat, state.tables)
  const roots = active.map((n) => plan.indices.get(n)!)

  let progress = false
  for (const [i, cnds] of candidates.entries()) {
    if (cnds.length === 1) continue
    plan.prepare(cndRanges, i)
    const newCnds = cnds.filter((c) => {
      plan.evaluate(c)
      for (let j = 0; j < roots.length; j++)
        if (plan.maxs[roots[j]] < limits[j]) return false
      return true
    })
    if (!newCnds.length) {
      state.reject()
      return false
    }
    if (newCnds.length !== cnds.length) {
      candidates[i] = newCnds
      cndRanges[i] = computeCndRanges(newCnds)
      progress = true
    }
  }
  if (progress) {
    state.candidates = candidates
    state.cndRanges = cndRanges
  }
  return true
}

// One ulp per operand's rounded result, with slack for computing the
// margin itself. Bound every intermediate magnitude, not just the output.
function margin(magnitude: number, terms: number) {
  return 8 * terms * (Number.EPSILON * magnitude + Number.MIN_VALUE)
}

type Axis = { key: string; terms: [string, number][]; slack: number }
type Axes = Map<AnyNode<OP>, Axis>

/** Project positive affine sums only for comparison. The magnitude estimate
 * includes fixed offsets, peer slots and intermediate sums, so a rounded
 * trade between two columns can never decide a tie or cross a filter. */
function linearAxes<ID>(state: State<OP, ID>) {
  const axes: Axes = new Map()
  // After reaffine most graphs only contain scalar offsets plus one read.
  // Avoid allocating projections for them.
  const reads = new Set<string>()
  let canCombine = false
  for (const node of state.nodeRanges.keys()) {
    if (node.op === 'read') reads.add(node.tag[state.cat]!)
    if (node.op === 'sum' && node.x.filter((x) => x.op !== 'const').length > 1)
      canCombine = true
  }
  if (!canCombine) return axes
  const linear = new Map<
    AnyNode<OP>,
    {
      terms: [string, number][]
      scale: number
      error: number
    }
  >()
  for (const node of state.nodeRanges.keys()) {
    if (node.op === 'const' && typeof node.ex === 'number') {
      linear.set(node, { terms: [], scale: Math.abs(node.ex), error: 0 })
    } else if (node.op === 'read') {
      const key = node.tag[state.cat]!
      let scale = 0
      for (const slot of state.cndRanges) {
        const r = slot[key]
        if (r) scale += Math.max(Math.abs(r.min), Math.abs(r.max))
      }
      linear.set(node, {
        terms: [[key, 1]],
        scale,
        error: margin(scale, state.cndRanges.length),
      })
    } else if (node.op === 'prod') {
      // Only a single fixed multiplier per operation. Combining a chain
      // of factors can hide intermediate underflow or overflow.
      if (node.x.length !== 2) continue
      const [a, b] = node.x
      const [fixed, variable] = a.op === 'const' ? [a, b] : [b, a]
      const input = linear.get(variable)
      if (fixed.op !== 'const' || !input) continue
      const factor = fixed.ex
      if (!(factor > 0) || !Number.isFinite(factor)) continue
      const terms: Axis['terms'] = input.terms.map(([key, weight]) => [
        key,
        weight * factor,
      ])
      if (
        terms.some(
          ([, weight]) => weight < 2 ** -1022 || !Number.isFinite(weight)
        )
      )
        continue
      const scale = input.scale * factor
      linear.set(node, {
        terms,
        scale,
        error: input.error * factor + margin(scale, node.x.length),
      })
    } else if (node.op === 'sum' && node.x.every((x) => linear.has(x))) {
      const parts = node.x.map((x) => linear.get(x)!)
      // Do not expand a shared subgraph once per path through the DAG.
      const weights = new Map<string, number>()
      for (const part of parts)
        for (const [key, weight] of part.terms)
          weights.set(key, (weights.get(key) ?? 0) + weight)
      const terms = [...weights]
      if (terms.some(([, weight]) => !Number.isFinite(weight))) continue
      const scale = parts.reduce((s, part) => s + part.scale, 0)
      const error = parts.reduce(
        (s, part) => s + part.error,
        margin(scale, node.x.length)
      )
      linear.set(node, { terms, scale, error })
      if (terms.length < 2 || !Number.isFinite(error)) continue
      let key = `\u{F33D}${axes.size}`
      while (reads.has(key)) key += '_'
      axes.set(node, {
        key,
        terms,
        slack: error + margin(scale, terms.length),
      })
    }
  }
  return axes
}

/** A sufficient input gap for a *strict* score gain. Weak monotonicity alone
 * also covers caps, branch selectors, filters and rounded ties. Follow only
 * unconditional sums and nonnegative products from the objective. At each
 * operation allow for rounding both builds, including cancellation in a sum.
 * Unknown/overflowing margins conservatively keep the rank guard. */
function strictGaps<ID>(state: State<OP, ID>, axes: Axes) {
  const { nodes, nodeRanges, cndRanges } = state
  const required = new Map<AnyNode<OP>, number>([[nodes[0], 0]])
  const gaps = new Map<string, number>()
  function requireGap(node: AnyNode<OP>, gap: number) {
    if (gap < (required.get(node) ?? Number.POSITIVE_INFINITY))
      required.set(node, gap)
  }
  // nodeRanges is in postorder. A shared node can use its best strict path.
  for (const node of [...nodeRanges.keys()].reverse()) {
    const gap = required.get(node)
    if (gap === undefined) continue
    const axis = axes.get(node)
    if (axis) {
      gaps.set(axis.key, gap + axis.slack)
    } else if (node.op === 'read') {
      const key = node.tag[state.cat]!
      let scale = 0
      for (const slot of cndRanges) {
        const r = slot[key]
        if (r) scale += Math.max(Math.abs(r.min), Math.abs(r.max))
      }
      const limit = gap + margin(scale, cndRanges.length)
      if (limit < (gaps.get(key) ?? Number.POSITIVE_INFINITY))
        gaps.set(key, limit)
    } else if (node.op === 'sum') {
      let scale = 0
      for (const x of node.x) {
        const r = nodeRanges.get(x)!
        scale += Math.max(Math.abs(r.min), Math.abs(r.max))
      }
      const limit = gap + margin(scale, node.x.length)
      for (const x of node.x) requireGap(x, limit)
    } else if (node.op === 'prod') {
      const lower = [1],
        upper = [1]
      for (const x of node.x) {
        const r = nodeRanges.get(x)!
        if (!(r.min >= 0)) break
        lower.push(lower.at(-1)! * r.min)
        upper.push(upper.at(-1)! * r.max)
      }
      if (lower.length !== node.x.length + 1) continue
      let limit = gap
      for (let i = node.x.length - 1; i >= 0; --i) {
        // For p*x, a gain in x contributes at least min(p) times that
        // gain. Likewise for p. A possibly zero multiplier proves nothing.
        limit += margin(upper[i + 1], 1)
        requireGap(node.x[i], limit / lower[i])
        limit /= nodeRanges.get(node.x[i])!.min
      }
    }
  }
  return gaps
}

type Entry<ID> = { candidate: Candidate<ID>; stats: number[]; rank: number }

function compareStats<ID>(a: Entry<ID>, b: Entry<ID>) {
  for (let k = a.stats.length - 1; k >= 0; --k) {
    const diff = b.stats[k] - a.stats[k]
    if (diff) return diff
  }
  return a.rank - b.rank
}

function dominates<ID>(
  a: Entry<ID>,
  b: Entry<ID>,
  gaps: number[],
  projections: (Axis | undefined)[]
) {
  let wins = a.rank <= b.rank
  for (let k = 0; k < gaps.length; ++k) {
    if (!(a.stats[k] >= b.stats[k])) return false
    const axis = projections[k]
    if (
      axis &&
      a.stats[k] - b.stats[k] <= axis.slack &&
      axis.terms.some(
        ([key]) => (a.candidate[key] ?? 0) !== (b.candidate[key] ?? 0)
      )
    )
      return false
    if (!wins && a.stats[k] - b.stats[k] > gaps[k]) wins = true
  }
  return wins
}

/** Compare only mutually substitutable items, using the full search's
 * monotonicities and score margins (even for a single grouped bucket). */
export function dominance<ID>(state: State<OP, ID>) {
  const axes = linearAxes(state)
  const directions = axes.size
    ? getMonotonicities(
        state.nodes.slice(0, state.minimum.length),
        state.cat,
        state.nodeRanges,
        axes
      )
    : state.monotonicities
  const byKey = new Map([...axes.values()].map((axis) => [axis.key, axis]))
  const strict = strictGaps(state, axes)
  function pruneSlot(
    items: Candidate<ID>[],
    ranges: Record<string, Range>,
    topN: number,
    ranks?: ReadonlyMap<ID, number>
  ) {
    if (items.length <= topN) return items
    const keys: string[] = [],
      signs: number[] = [],
      gaps: number[] = []
    const incomparable: string[] = []
    const projections: (Axis | undefined)[] = []
    for (const [key, { inc, dec }] of directions) {
      const axis = byKey.get(key)
      const r = ranges[key]
      if (inc && dec) continue
      if (!axis && (!r || r.min === r.max)) continue
      if (!inc && !dec) {
        if (axis) incomparable.push(...axis.terms.map(([key]) => key))
        else incomparable.push(key)
      } else {
        projections.push(axis)
        keys.push(key)
        signs.push(inc ? 1 : -1)
        gaps.push(
          inc
            ? (strict.get(key) ?? Number.POSITIVE_INFINITY)
            : Number.POSITIVE_INFINITY
        )
      }
    }
    const groups = new Map<string, Entry<ID>[]>()
    for (const candidate of items) {
      let signature = ''
      for (const key of incomparable) signature += `,${candidate[key] ?? 0}`
      let group = groups.get(signature)
      if (!group) groups.set(signature, (group = []))
      const stats = []
      for (let k = 0; k < keys.length; ++k) {
        const axis = projections[k]
        const value = axis
          ? axis.terms.reduce(
              (s, [key, factor]) => s + (candidate[key] ?? 0) * factor,
              0
            )
          : (candidate[keys[k]] ?? 0)
        stats.push(value * signs[k])
      }
      group.push({ candidate, stats, rank: ranks?.get(candidate.id) ?? 0 })
    }
    const kept: Candidate<ID>[] = []
    for (const group of groups.values()) {
      group.sort(compareStats)
      let survivors = 0
      for (const item of group) {
        let needed = topN
        for (let j = 0; needed && j <= survivors - needed; ++j)
          if (dominates(group[j], item, gaps, projections)) --needed
        if (needed) {
          group[survivors++] = item
          kept.push(item.candidate)
        }
      }
    }
    return kept.length === items.length ? items : kept
  }
  // Reuse a decision only when its proof also applies to the new graph.
  // In particular a capped objective and an uncapped one may have the same
  // directions but different strict gaps.
  let signature: string | undefined
  return Object.assign(pruneSlot, {
    signature: () =>
      (signature ??= JSON.stringify(
        [...directions].map(([key, { inc, dec }]) => [
          key,
          inc,
          dec,
          strict.get(key),
          byKey.get(key)?.terms,
          byKey.get(key)?.slack,
        ])
      )),
  })
}

function sameDirections(a: Monotonicities, b: Monotonicities) {
  if (a.size !== b.size) return false
  for (const [key, m] of a) {
    const other = b.get(key)
    if (!other || m.inc !== other.inc || m.dec !== other.dec) return false
  }
  return true
}

/** Remove candidates that are never in the `topN` builds */
export function pruneBottom<ID>(
  state: State<OP, ID>,
  topN: number,
  ranks?: ReadonlyMap<ID, number>[],
  cache?: PruneCache<ID>,
  preserveSlots?: readonly number[]
) {
  if (state.candidates.every((slot) => slot.length <= topN)) return
  const { monotonicities } = state
  let pruneSlot: ReturnType<typeof dominance<ID>> | undefined
  const ranges = [...state.cndRanges]
  const candidates = state.candidates.map((slot, i) => {
    if (slot.length <= topN || preserveSlots?.includes(i)) return slot
    const previous = cache?.get(slot)
    if (
      previous?.monotonicities &&
      sameDirections(previous.monotonicities, monotonicities)
    )
      return slot
    pruneSlot ??= dominance(state)
    if (
      previous?.reduced &&
      previous.reduced.signature === pruneSlot.signature()
    ) {
      const { kept } = previous.reduced
      ranges[i] = cache!.get(kept)!.ranges
      return kept
    }
    const kept = pruneSlot(slot, ranges[i], topN, ranks?.[i])
    if (kept !== slot) {
      if (cache) {
        const entry = previous ?? { ranges: ranges[i] }
        entry.reduced = { signature: pruneSlot.signature(), kept }
        cache.set(slot, entry)
      }
      ranges[i] = computeCndRanges(kept)
    }
    if (previous && kept === slot) previous.monotonicities = monotonicities
    else cache?.set(kept, { ranges: ranges[i], monotonicities })
    return kept
  })
  if (candidates.some((slot, i) => slot !== state.candidates[i])) {
    state.candidates = candidates
    state.cndRanges = ranges
  }
}

const offset = Symbol()
/**
 * Replace `read`/`sum`/`prod` combinations with smaller `read` nodes. If changes are made,
 * `candidates` will be replaced with new values with all string keys replaced, maintaining only 'id'.
 */
export function reaffine<ID>(
  state: State<OP, ID>,
  keepKeys = false,
  cache?: PruneCache<ID>
) {
  const { nodes, cat, candidates } = state
  type Weight = Record<string | typeof offset, number>
  const weights = new Map<AnyNode<OP>, Weight>()
  traverse(nodes, (n, visit) => {
    n.x.forEach(visit)
    n.br.forEach(visit)

    if (n.br.length) return
    const x = n.x.map((n) => weights.get(n)!)
    if (x.some((w) => !w)) return

    let weight: Weight
    switch (n.op) {
      case 'sum': {
        weight = { [offset]: x.reduce((acu, w) => acu + w[offset], 0) }
        for (const w of x)
          for (const [k, v] of Object.entries(w))
            weight[k] = (weight[k] ?? 0) + v
        break
      }
      case 'prod': {
        const idx = n.x.findIndex((n) => n.op !== 'const')
        if (n.x.find((n, i) => n.op !== 'const' && i !== idx)) return // multiple non-const terms
        weight = idx !== -1 ? { ...x[idx] } : { [offset]: 1 }
        const factor = x.reduce((f, w, i) => (i === idx ? f : f * w[offset]), 1)
        if (factor !== 1) {
          Object.keys(weight).forEach((k) => (weight[k] *= factor))
          weight[offset] *= factor
        }
        break
      }
      case 'read':
        weight = { [n.tag[cat]!]: 1, [offset]: 0 }
        break
      case 'const':
        if (typeof n.ex !== 'number') return
        weight = { [offset]: n.ex }
        break
      default:
        return
    }
    weights.set(n, weight)
  })

  const topWeights = new Map<AnyNode<OP>, Weight>()
  traverse(nodes, (n, visit) => {
    const w = weights.get(n)
    // Make sure `n` contains a variable, i.e., `w` has some string keys
    if (w && Object.keys(w).length) topWeights.set(n, w)
    else {
      n.x.forEach(visit)
      n.br.forEach(visit)
    }
  })
  const shouldChange = [...topWeights.keys()].some((n) => {
    if (n.op === 'const' || n.op === 'read') return false
    if (n.op === 'sum' && n.x.length === 2)
      if (n.x[0].op === 'const' && n.x[1].op === 'read') return false
      else if (n.x[1].op === 'const' && n.x[0].op === 'read') return false
    return true
  })
  if (!shouldChange) return

  // { cat1:w1 cat2:w2 .. } => "!cat1:<w1>:cat2:<w2>:.." with PUA chars
  // instead of `!` and `:` to minimize the chance of them being in some `cat`s
  let readNames = new Map(
    [...topWeights.values()].map((w) => {
      const keys = Object.keys(w).sort()
      if (keys.length === 1 && w[keys[0]] === 1) return [w, keys[0]]
      // skip `w[offset]` because it doesn't go into the new `Read` nodes
      return [w, `\u{F33D}${keys.flatMap((k) => [k, w[k]]).join('\u{F00D}')}`]
    })
  )
  if (!keepKeys && !isDebug('calc')) {
    // "!cat1:<w1>:cat2:<w2>:.." => "cX" (skipped in debug mode)
    const map = new Map([...readNames.values()].map((id, i) => [id, `c${i}`]))
    readNames = new Map([...readNames].map(([w, id]) => [w, map.get(id)!]))
  }

  const weightNodes = new Map<Weight, NumNode<OP>>()
  const columns = new Map<string, [string, number][]>()
  for (const [w, name] of readNames) {
    const node = read({ [cat]: name })
    weightNodes.set(w, w[offset] !== 0 ? sum(w[offset], node) : node)
    // Different offsets can share the same candidate column.
    if (!columns.has(name)) columns.set(name, Object.entries(w))
  }
  // A shared bucket can be projected differently for each bonus. Include
  // output names, input term order and exact multipliers, excluding offsets
  // (which live in the graph). Keep the projected slot identity for pruneBottom.
  const key =
    cache &&
    JSON.stringify([...columns], (_, v) =>
      typeof v === 'number' && !Number.isFinite(v) ? String(v) : v
    )
  state.candidates = candidates.map((cnds) => {
    let projections: Map<string, Candidate<ID>[]> | undefined
    if (cache && key && cnds.length > 1) {
      let entry = cache.get(cnds)
      if (!entry) {
        entry = { ranges: computeCndRanges(cnds) }
        cache.set(cnds, entry)
      }
      projections = entry.affine ??= new Map()
      const cached = projections.get(key)
      if (cached) return cached
    }
    const projected = cnds.map((c) => {
      const result = { id: c['id'] } as Candidate<ID>
      for (const [name, terms] of columns) {
        let value = 0
        for (const [key, scale] of terms) value += (c[key] ?? 0) * scale
        if (value !== 0 || !keepKeys) result[name] = value
      }
      return result
    })
    if (projections && key) {
      if (projections.size >= 8)
        projections.delete(projections.keys().next().value!)
      projections.set(key, projected)
    }
    return projected
  })
  if (cache)
    state.cndRanges = state.candidates.map(
      (slot) => cache.get(slot)?.ranges ?? computeCndRanges(slot)
    )
  state.nodes = mapBottomUp(nodes, (n, o) => {
    const w = topWeights.get(o)
    return w ? weightNodes.get(w)! : n
  })
}

/** Get range assuming any item in `cnds` can be selected */
export function computeCndRanges<ID>(cnds: Candidate<ID>[]): CndRanges[number] {
  const result: Record<string, Range> = Object.create(null)
  const counts: Record<string, number> = Object.create(null)
  for (const c of cnds as Candidate[]) {
    for (const key in c) {
      if (key === 'id' || !Object.hasOwn(c, key)) continue
      const value = c[key]
      const range = result[key]
      if (!range) {
        result[key] = {
          min: value,
          max: value,
          integer: Number.isInteger(value),
        }
        counts[key] = 1
      } else {
        counts[key]++
        if (!Number.isInteger(value)) range.integer = false
        if (Number.isNaN(value)) range.min = range.max = value
        else {
          if (range.min > value) range.min = value
          if (range.max < value) range.max = value
        }
      }
    }
  }
  // Missing stats contribute zero. Account for gaps once per key, including
  // stats that first appear on a later candidate.
  for (const key in result) {
    if (counts[key] === cnds.length) continue
    const range = result[key]
    if (range.min > 0) range.min = 0
    if (range.max < 0) range.max = 0
  }
  return result
}

function getMonotonicities(
  nodes: NumNode<OP>[],
  cat: string,
  nodeRanges: NodeRanges,
  axes?: Axes
): Monotonicities {
  const mon = new Map<AnyNode<OP>, Monotonicity>()
  const toVisit: { node: AnyNode<OP>; inc: boolean }[] = []
  const result = new Map<string, Monotonicity>()

  // `inc` if `node` is strictly increasing in *some* valid regions.
  // `!inc` if `node` is strictly decreasing in *some* valid regions.
  // Consequently, if both `inc` and `!inc` are called on the same
  // node, the node itself is non-monotonic.
  function visit(node: AnyNode<OP>, inc: boolean) {
    if (!mon.has(node)) mon.set(node, { inc: true, dec: true })
    const m = mon.get(node)!
    if (inc && m.dec) m.dec = false
    else if (!inc && m.inc) m.inc = false
    else return // no update
    toVisit.push({ node, inc })
  }

  nodes.forEach((node) => visit(node, true))
  // Cannot use `traverse` because each node is visited twice, once for `inc` and once for `dec`
  while (toVisit.length) {
    const { node, inc } = toVisit.pop()!
    const axis = axes?.get(node)
    if (axis) {
      result.set(axis.key, mon.get(node)!)
      continue
    }
    switch (node.op) {
      case 'read': {
        // Distinct reads of one stat may only be deduplicated after pruning.
        const key = node.tag[cat]!
        const current = result.get(key)
        if (current) {
          if (inc) current.dec = false
          else current.inc = false
        } else result.set(key, mon.get(node)!)
        break
      }
      case 'const':
        break
      case 'sum':
      case 'min':
      case 'max':
        node.x.forEach((n) => visit(n, inc))
        break
      case 'thres': {
        node.x.forEach((n) => visit(n, inc))
        // An invalid subscript in the comparison can select the fallback
        // even for an otherwise monotone table. Preserve every input to it.
        for (const test of node.br) {
          const r = nodeRanges.get(test)!
          if (r.min <= r.max) continue
          traverse([test], (arg, descend) => {
            if (arg.op === 'read') {
              visit(arg, true)
              visit(arg, false)
            }
            arg.x.forEach(descend)
            arg.br.forEach(descend)
          })
        }
        const ge = nodeRanges.get(node.x[0])!
        const lt = nodeRanges.get(node.x[1])!
        // if `br` is not visited, both branches are constants and equal
        if (ge.max > lt.min) {
          visit(node.br[0], inc)
          visit(node.br[1], !inc)
        }
        if (ge.min < lt.max) {
          visit(node.br[0], !inc)
          visit(node.br[1], inc)
        }
        break
      }
      case 'sumfrac': {
        const [x, c] = node.x.map((n) => nodeRanges.get(n)!)
        // if `x` is not visited, `c == 0` and `node == 1`
        if (c.min < 0) visit(node.x[0], !inc)
        if (c.max > 0) visit(node.x[0], inc)
        // if `c` is not visited, `x == 0` and `node == 0`
        if (x.min < 0) visit(node.x[1], inc)
        if (x.max > 0) visit(node.x[1], !inc)
        break
      }
      case 'prod': {
        const r = nodeRanges.get(node)!
        if (r.min < 0 && r.max > 0) {
          // unsupported zero-crossing
          node.x.forEach((n) => visit(n, true))
          node.x.forEach((n) => visit(n, false))
        } else {
          const absInc = inc === r.max > 0 // |node| is increasing in some regions
          node.x.forEach((n) => visit(n, absInc === nodeRanges.get(n)!.max > 0))
        }
        break
      }
      case 'match':
      case 'lookup':
        node.x.forEach((n) => visit(n, inc))
        node.br.forEach((n) => visit(n, true))
        node.br.forEach((n) => visit(n, false))
        break
      case 'subscript': {
        const {
          br: [br],
          ex: arr,
        } = node
        if (
          typeof arr[0] === 'number' &&
          !Number.isNaN(nodeRanges.get(node)!.min)
        ) {
          let { min: start, max: last } = nodeRanges.get(br)!
          start = Math.max(0, Math.ceil(start))
          last = Math.min(last, arr.length - 1)
          for (let i = start + 1; i <= last; i++)
            if (arr[i - 1] < arr[i]) {
              visit(br, inc)
              break
            }
          for (let i = start + 1; i <= last; i++)
            if (arr[i - 1] > arr[i]) {
              visit(br, !inc)
              break
            }
        } else {
          visit(br, true)
          visit(br, false)
        }
        break
      }
      case 'custom':
        customOps[node.ex]
          .monotonicity(node.x.map((n) => nodeRanges.get(n)!))
          .forEach((t, i) => {
            if (!t.inc) visit(node.x[i], !inc)
            if (!t.dec) visit(node.x[i], inc)
          })
        break
      default:
        assertUnreachable(node)
    }
  }
  return result
}
