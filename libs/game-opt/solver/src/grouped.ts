import {
  computeCndRanges,
  normalizeGroupedInputs,
  prepareGroupedGraph,
  type Candidate,
  type Range,
} from '@genshin-optimizer/pando/engine'
import { buildCount, type CandidateGroup, type Work } from './common.js'
import type { SolverConfig } from './solver.js'

export type DeferredGroup<ID> = {
  count: number
  upperBound: number
  expand: (cutoff: number) => Work<ID>[]
}

export function prepareGroups<ID extends string | number>(
  cfg: SolverConfig<ID>,
  groups: CandidateGroup<ID>[],
  preserveArithmetic: boolean
) {
  const { minimum } = cfg
  // Ordinary set groups have always folded fixed bonuses before reaffining
  // per slot. Only partitions of a common search need a shared affine basis.
  const normalized = preserveArithmetic
    ? normalizeGroupedInputs(cfg.nodes, cfg.candidates, 'q', minimum)
    : cfg
  // Many partitions share the exact same ID list for a given slot and set.
  const slots = normalized.candidates.map((slot) => ({
    byId: new Map(slot.map((c) => [c.id, c])),
    buckets: new Map<readonly ID[], {
      items: Candidate<ID>[]
      ids: readonly ID[]
      ranges: Record<string, Range>
      original?: Record<string, Range>
    }>(),
    eligible: new Set<ID>(),
  }))
  const valid = groups.filter((ids) => {
    if (ids.length !== slots.length || ids.some((list) => !list.length))
      return false
    ids.forEach((list, i) => {
      const { byId, buckets, eligible } = slots[i]
      if (buckets.has(list)) return
      const items = list.map((id) => {
        eligible.add(id)
        return byId.get(id)!
      })
      buckets.set(list, { items, ids: list, ranges: computeCndRanges(items) })
    })
    return true
  })
  const candidates = normalized.candidates.map((slot, i) =>
    slot.filter((c) => slots[i].eligible.has(c.id))
  )
  const global = prepareGroupedGraph(
    normalized.nodes,
    candidates,
    'q',
    minimum,
    cfg.groupReadKeys
  )
  const { nodes } = global
  // Prune each shared (slot, set) list once, before expanding it into works.
  // An ID removed here may still be required in another, overlapping list.
  slots.forEach(({ buckets, eligible }, i) => {
    if (i === 0 && cfg.firstSlotGroups) return
    eligible.clear()
    const ranks = new Map(candidates[i].map(({ id }, index) => [id, index]))
    for (const bucket of buckets.values()) {
      if (bucket.items.length > cfg.topN) {
        const kept = global.pruneSlot(bucket.items, bucket.ranges, cfg.topN, ranks)
        if (kept !== bucket.items) {
          bucket.ids = kept.map((c) => c.id)
          if (!preserveArithmetic) bucket.original = bucket.ranges
          bucket.ranges = computeCndRanges(kept)
        }
      }
      for (const id of bucket.ids) eligible.add(id)
    }
    candidates[i] = candidates[i].filter((c) => eligible.has(c.id))
  })
  const total = valid.reduce((sum, ids) => sum + buildCount(ids), 0)
  const products = valid.map((group) => group.map((list, i) => slots[i].buckets.get(list)!))
  const deferred: DeferredGroup<ID>[] = []
  function expand(plan: typeof global, cutoff: number, first?: readonly ID[]) {
    const works: (Work<ID> & { upperBound: number })[] = []
    for (const group of products) {
      const slotRanges = group.map((bucket) => bucket.ranges)
      if (first) slotRanges[0] = plan.ranges[0]
      const originalRanges = group.some((bucket) => bucket.original)
        ? group.map((bucket) => bucket.original ?? bucket.ranges)
        : undefined
      const graph = plan.forGroup(originalRanges ?? slotRanges)
      const upperBound = graph.upperBound(originalRanges ?? slotRanges)
      if (upperBound === undefined || upperBound < cutoff) continue
      const ids = group.map((bucket) => bucket.ids)
      if (first) ids[0] = first
      const work: Work<ID> & { upperBound: number } = {
        ids,
        count: buildCount(ids),
        upperBound,
      }
      if (first || graph.nodes !== nodes) work.nodes = graph.nodes
      if (originalRanges) work.originalRanges = originalRanges
      works.push(work)
    }
    return works.sort((a, b) => b.upperBound - a.upperBound)
  }
  if (!cfg.firstSlotGroups || !total)
    return {
      nodes,
      minimum,
      candidates,
      works: expand(global, minimum[0]),
      deferred,
      total,
    }

  // Bound each configuration once over the eligible union. Defer the
  // (potentially thousands of) inner groups until a worker needs them.
  const unassigned = new Set(slots[0].eligible)
  for (const list of slots[0].buckets.keys())
    if (list.length !== unassigned.size || new Set(list).size !== list.length)
      throw new RangeError('Each filter group must admit the full first slot')
  const perChoice = products.reduce((sum, group) =>
    sum + group.slice(1).reduce((n, bucket) => n * bucket.ids.length, 1), 0)
  for (const first of cfg.firstSlotGroups) {
    if (!first.length || first.some((id) => !unassigned.delete(id)))
      throw new RangeError('First-slot groups must form a disjoint partition')
    const ranges = global.ranges.slice()
    ranges[0] = computeCndRanges(first.map((id) => slots[0].byId.get(id)!))
    const upperBound = global.upperBound(ranges)
    if (upperBound === undefined) continue
    deferred.push({
      count: perChoice * first.length,
      upperBound,
      expand(cutoff) {
        const plan = prepareGroupedGraph(
          nodes,
          candidates,
          'q',
          minimum,
          cfg.groupReadKeys,
          ranges
        )
        return expand(plan, cutoff, first)
      },
    })
  }
  if (unassigned.size)
    throw new RangeError('First-slot partition is missing candidates')
  deferred.sort((a, b) => b.upperBound - a.upperBound)
  // Every deferred work item supplies its own graph. Avoid cloning all
  // configurations' lookup tables into every worker at initialization.
  return { nodes: [], minimum, candidates, works: [], deferred, total }
}
