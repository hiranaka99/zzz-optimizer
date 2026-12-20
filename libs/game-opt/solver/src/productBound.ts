import {
  type Candidate,
  type NumTagFree,
  type Range,
  RangePlan,
  type SetBudget,
  setIndicator,
} from '@genshin-optimizer/pando/engine'

type Bucket = { items: Candidate<unknown>[] }
type Linear = {
  offset: number
  weights: Map<string, number>
  scale: number
  pairs: Map<string, number>
  fours: Map<string, number>
}

function linear(offset = 0): Linear {
  return {
    offset,
    weights: new Map(),
    scale: Math.abs(offset),
    pairs: new Map(),
    fours: new Map(),
  }
}

function add(target: Linear, source: Linear, factor = 1) {
  target.offset += source.offset * factor
  target.scale += source.scale * Math.abs(factor)
  for (const column of ['weights', 'pairs', 'fours'] as const)
    for (const [key, w] of source[column])
      target[column].set(key, (target[column].get(key) ?? 0) + w * factor)
}

/** Project the whole inventory for a deferred configuration. For each
 * subset of slots, select the best reachable pair or four (including its
 * own pair). Disjoint subsets may reuse a set, a safe relaxation. Free
 * choices cover all unmatched discs, including a fifth or sixth match.
 * Cost is linear in inventory and set count, with no group expansion. */
function budgetMaximum(form: Linear, group: Bucket[], budget: SetBudget) {
  const sets = new Map<string, number[]>()
  const free: number[] = []
  const terms = [...form.weights]
  for (const { items } of group) {
    let best = Number.NEGATIVE_INFINITY
    for (const item of items) {
      let value = 0
      for (const [key, weight] of terms) value += (item[key] ?? 0) * weight
      best = Math.max(best, value)
      const key = budget.keys.find((k) => item[k] === 1)
      if (!key) continue
      let slots = sets.get(key)
      if (!slots)
        sets.set(
          key,
          (slots = Array(group.length).fill(Number.NEGATIVE_INFINITY))
        )
      slots[free.length] = Math.max(slots[free.length], value)
    }
    free.push(best)
  }
  const best = new Float64Array(1 << group.length)
  for (let mask = 1; mask < best.length; mask++) {
    const bit = mask & -mask
    const rest = mask ^ bit
    best[mask] = free[31 - Math.clz32(bit)] + best[rest]
    const slots = free.flatMap((_, i) => (mask & (1 << i) ? [i] : []))
    if (slots.length === 2 || slots.length === 4)
      for (const [key, choices] of sets) {
        let score = Math.max(0, form.pairs.get(key) ?? 0)
        if (slots.length === 4) score += Math.max(0, form.fours.get(key) ?? 0)
        for (const i of slots) score += choices[i]
        best[mask] = Math.max(best[mask], score)
      }
    // Either the lowest slot is free, or it belongs to a pair or four.
    for (let sub = (mask - 1) & mask; sub; sub = (sub - 1) & mask)
      if (sub & bit)
        best[mask] = Math.max(best[mask], best[sub] + best[mask ^ sub])
  }
  return form.offset + best[best.length - 1]
}

/** Project each shared bucket only once. The maximum of a sum over a
 * Cartesian product is the sum of the per-slot maxima. */
function support(form: Linear, budget?: SetBudget) {
  if (budget) return (group: Bucket[]) => budgetMaximum(form, group, budget)
  const cache = new WeakMap<Bucket, number>()
  const terms = [...form.weights]
  return (group: Bucket[]) => {
    let total = form.offset
    for (const bucket of group) {
      let best = cache.get(bucket)
      if (best === undefined) {
        best = Number.NEGATIVE_INFINITY
        for (const item of bucket.items) {
          let value = 0
          for (const [key, weight] of terms) value += (item[key] ?? 0) * weight
          best = Math.max(best, value)
        }
        cache.set(bucket, best)
      }
      total += best
    }
    return total
  }
}

/** AM-GM after dividing each positive factor by its midpoint. Anchors
 * affect tightness only. The leaf graph is never rewritten here. */
export function productBound(
  root: NumTagFree,
  ranges: Record<string, Range>[],
  budget?: SetBudget
) {
  if (root.op !== 'prod' || ranges.length > 8) return
  const plan = new RangePlan([root], 'q', undefined, budget)
  if (plan.indices.size > 256) return
  plan.prepare(ranges)
  // Decline ill-conditioned inputs, overflow and very small factors. Each
  // expanded monomial below contains at most one read and 16 multipliers.
  for (const [node, i] of plan.indices) {
    if (
      node.op === 'const' &&
      node.ex !== 0 &&
      !(Math.abs(Number(node.ex)) >= 1e-10 && Math.abs(Number(node.ex)) <= 1e10)
    )
      return
    if (!(plan.mins[i] >= -1e20 && plan.maxs[i] <= 1e20)) return
  }
  const lo = (n: NumTagFree) => plan.mins[plan.indices.get(n)!]
  const hi = (n: NumTagFree) => plan.maxs[plan.indices.get(n)!]
  const factors: NumTagFree[] = []
  let multiplier = 1
  let steps = 0
  let scales = 0
  function collect(n: NumTagFree) {
    if (++steps > 512) return
    if (n.op === 'prod') n.x.forEach(collect)
    else if (n.op === 'const') {
      scales++
      multiplier *= n.ex
    } else factors.push(n)
  }
  collect(root)
  if (factors.length < 2 || factors.length > 8 || !(multiplier > 0)) return

  // An endpoint bounds a selected literal exactly. An arbitrary expression
  // in an arm might be reaffined by the worker and round differently.
  function literalArms(n: NumTagFree): boolean {
    if (++steps > 512) return false
    return n.op === 'const' || (n.op === 'thres' && n.x.every(literalArms))
  }

  function affine(n: NumTagFree, sign = 1): Linear | undefined {
    if (++steps > 512) return
    if (n.op === 'const') return linear(n.ex)
    if (n.op === 'read') {
      const key = n.tag['q']!
      const form = linear()
      form.weights.set(key, 1)
      for (const slot of ranges) {
        const r = slot[key]
        if (r) form.scale += Math.max(Math.abs(r.min), Math.abs(r.max))
      }
      return form
    }
    if (n.op === 'sum') {
      const form = linear()
      for (const arg of n.x) {
        const term = affine(arg, sign)
        if (!term) return
        add(form, term)
      }
      return form
    }
    if (n.op === 'prod') {
      let scale = 1
      let term: Linear | undefined
      for (const arg of n.x) {
        if (arg.op === 'const') {
          scales++
          scale *= arg.ex
        }
      }
      for (const arg of n.x)
        if (arg.op !== 'const' && (term || !(term = affine(arg, sign * scale))))
          return
      const form = linear()
      add(form, term ?? linear(1), scale)
      return form
    }
    if (n.op === 'min' && sign > 0) {
      const input = n.x.find((x) => x.op !== 'const')
      if (input) return affine(input, sign)
    }
    if (n.op === 'thres' && literalArms(n)) {
      const gate = budget && setIndicator(n, 'q', budget)
      const value = sign > 0 ? hi(n) : lo(n)
      if (!gate) return linear(value)
      const form = linear()
      form.scale = Math.abs(value)
      const bonuses = gate.pieces === 2 ? form.pairs : form.fours
      bonuses.set(gate.key, value)
      return form
    }
    return
  }
  // On [l,h] the chord of x/(x+y) is an upper bound (fixed x > 0).
  function fraction(n: NumTagFree) {
    const [x, y] = n.x
    if (x.op !== 'const' || !(x.ex > 0 && lo(y) >= 0)) return
    const input = affine(y, -1)
    if (!input || input.scale > 1e4 * x.ex) return
    const slope = x.ex / ((x.ex + lo(y)) * (x.ex + hi(y)))
    const form = linear(slope * (x.ex + lo(y) + hi(y)))
    add(form, input, -slope)
    return form
  }
  // For a bilinear term use the McCormick upper envelope of t*t with
  // t = (k*x + y/k)/2 >= sqrt(x*y). A single projection bounds both
  // inputs together. For a fixed slope s the worst residual t*t - s*t
  // occurs at an endpoint, so only two scalar maxima are needed per slot.
  const corrections: ((group: Bucket[]) => number)[] = []
  function bilinear(n: NumTagFree, anchor: number) {
    if (n.op !== 'sum' || n.x.length !== 2) return
    const [c, xy] = n.x[0].op === 'const' ? n.x : [n.x[1], n.x[0]]
    if (c.op !== 'const' || xy.op !== 'prod' || xy.x.length !== 2) return
    const [x, y] = xy.x
    if (lo(x) < 0 || lo(y) < 0 || !(hi(x) > 0 && hi(y) > 0)) return
    const a = affine(x),
      b = affine(y)
    if (!a || !b) return
    const k = Math.sqrt((lo(y) + hi(y)) / (lo(x) + hi(x)))
    if (!(k >= 1e-5 && k <= 1e5)) return
    const t = linear()
    add(t, a, k / 2)
    add(t, b, 0.5 / k)
    const upper = support(t, budget)
    const low = (lo(x) * k + lo(y) / k) / 2
    const high = (hi(x) * k + hi(y) / k) / 2
    const slope = low + (high - low) * 0.65
    const form = linear(c.ex)
    add(form, t, slope)
    form.scale += t.scale * t.scale
    corrections.push((group) => {
      const u = Math.min(high, upper(group))
      return Math.max(low * (low - slope), u * (u - slope)) / anchor
    })
    return form
  }
  const normalized = linear()
  for (const n of factors) {
    if (!(lo(n) >= 0)) return
    const anchor = (lo(n) + hi(n)) / 2
    const form =
      n.op === 'sumfrac' ? fraction(n) : (affine(n) ?? bilinear(n, anchor))
    if (
      !form ||
      !(anchor >= 1e-10 && anchor <= 1e10) ||
      form.scale > 1e8 * anchor
    )
      return
    add(normalized, form, 1 / anchor)
    multiplier *= anchor
  }
  if (steps > 512 || scales > 16 || !Number.isFinite(normalized.scale)) return
  const maximum = support(normalized, budget)
  function boundGroup(group: Bucket[]) {
    let total = maximum(group)
    for (const correct of corrections) total += correct(group)
    // Cover rounding of the original / reaffined score, projection and
    // bound. Use the sum of absolute contributions before cancellation.
    // 1e-9 exceeds 4 million binary64 epsilons over <=512 expanded terms.
    const mean = (total + normalized.scale * 1e-9) / factors.length
    let bound = multiplier
    for (let i = 0; i < factors.length; i++) bound *= mean
    return bound > 1e-200 && mean > 0
      ? bound * (1 + 1e-9)
      : Number.POSITIVE_INFINITY
  }
  // Every normalized factor is at most two. Apply the same outward
  // allowance to the competing interval bound before taking the minimum.
  const delta = (normalized.scale + 1) * 1e-9
  const slack =
    multiplier * delta * factors.length * (2 + delta) ** (factors.length - 1)
  return Object.assign(boundGroup, { slack })
}
