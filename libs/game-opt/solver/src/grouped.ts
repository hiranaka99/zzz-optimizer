import {
  type Candidate,
  computeCndRanges,
  normalizeGroupedInputs,
  prepareGroupedGraph,
  type Range,
} from '@genshin-optimizer/pando/engine'
import { buildCount, type CandidateGroup, type Work } from './common.js'
import type { SolverConfig } from './solver.js'

export type DeferredGroup<ID> = {
  count: number
  upperBound: number
  expand: (cutoff: number) => Work<ID>[]
}

type Bucket<ID> = {
  items: Candidate<ID>[]
  ids: readonly ID[]
  ranges: Record<string, Range>
  restoreArithmetic?: boolean
  pruned?: Map<string, readonly ID[]>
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
    buckets: new Map<readonly ID[], Bucket<ID>>(),
    eligible: new Set<ID>(),
  }))
  let total = 0
  const products: Bucket<ID>[][] = []
  for (const ids of groups) {
    if (ids.length !== slots.length || ids.some((list) => !list.length))
      continue
    total += buildCount(ids)
    products.push(
      ids.map((list, i) => {
        const { byId, buckets, eligible } = slots[i]
        const cached = buckets.get(list)
        if (cached) return cached
        const items = list.map((id) => {
          eligible.add(id)
          return byId.get(id)!
        })
        const bucket = { items, ids: list, ranges: computeCndRanges(items) }
        buckets.set(list, bucket)
        return bucket
      })
    )
  }
  const union = normalized.candidates.map((slot, i) =>
    slot.filter((c) => slots[i].eligible.has(c.id))
  )
  const global = prepareGroupedGraph(
    normalized.nodes,
    union,
    'q',
    minimum,
    cfg.groupReadKeys
  )
  const { nodes, feasible: candidates } = global
  const canReaffine =
    !preserveArithmetic &&
    nodes.some((n) => n.op !== 'read' && n.op !== 'const')
  const ranks = candidates.map(
    (slot) => new Map(slot.map(({ id }, i) => [id, i]))
  )
  slots.forEach(({ buckets, eligible }, i) => {
    if (candidates[i] !== union[i]) {
      const feasible = new Set(candidates[i].map((c) => c.id))
      for (const bucket of buckets.values()) {
        const kept = bucket.items.filter((c) => feasible.has(c.id))
        if (kept.length === bucket.items.length) continue
        bucket.items = kept
        bucket.ids = kept.map((c) => c.id)
        if (canReaffine) bucket.restoreArithmetic = true
        else bucket.ranges = computeCndRanges(kept)
      }
    }
    if (i === 0 && cfg.firstSlotGroups) return
    eligible.clear()
    for (const bucket of buckets.values())
      if (bucket.items.length <= cfg.topN)
        for (const id of bucket.ids) eligible.add(id)
  })
  const deferred: DeferredGroup<ID>[] = []
  function expand(plan: typeof global, cutoff: number, first?: readonly ID[]) {
    const works: (Work<ID> & { upperBound: number })[] = []
    for (const group of products) {
      if (group.some((bucket) => !bucket.ids.length)) continue
      const slotRanges = group.map((bucket) => bucket.ranges)
      if (first) slotRanges[0] = plan.ranges[0]
      const graph = plan.forGroup(slotRanges)
      const upperBound = graph.upperBound(slotRanges)
      if (upperBound === undefined || upperBound < cutoff) continue
      // The same bucket can lose a different subset under a different bonus.
      // Track its union of survivors for the initial worker inventory.
      let restore = false
      const ids = group.map((bucket, i) => {
        if (first && !i) return first
        if (bucket.restoreArithmetic) restore = true
        if (bucket.items.length <= cfg.topN) return bucket.ids
        const pruneSlot = graph.pruneSlot
        const key = pruneSlot.signature()
        const cache = (bucket.pruned ??= new Map())
        let kept = cache.get(key)
        if (!kept) {
          const items = pruneSlot(
            bucket.items,
            bucket.ranges,
            cfg.topN,
            ranks[i]
          )
          kept = items === bucket.items ? bucket.ids : items.map((c) => c.id)
          cache.set(key, kept)
          if (!first) for (const id of kept) slots[i].eligible.add(id)
        }
        if (kept !== bucket.ids) restore = true
        return kept
      })
      const work: Work<ID> & { upperBound: number } = {
        ids,
        count: buildCount(ids),
        upperBound,
      }
      if (first || graph.nodes !== nodes) work.nodes = graph.nodes
      if (canReaffine && restore) work.originalRanges = slotRanges
      works.push(work)
    }
    return works.sort((a, b) => b.upperBound - a.upperBound)
  }
  if (!cfg.firstSlotGroups || !total) {
    const works = expand(global, minimum[0])
    return {
      nodes,
      minimum,
      candidates: candidates.map((slot, i) =>
        slot.filter((c) => slots[i].eligible.has(c.id))
      ),
      works,
      deferred,
      deferredLists: undefined,
      total,
    }
  }

  // Bound each configuration once over the eligible union. Defer the
  // (potentially thousands of) inner groups until a worker needs them.
  const unassigned = new Set(slots[0].eligible)
  for (const list of slots[0].buckets.keys())
    if (list.length !== unassigned.size || new Set(list).size !== list.length)
      throw new RangeError('Each filter group must admit the full first slot')
  const perChoice = products.reduce(
    (sum, group) =>
      sum + group.slice(1).reduce((n, bucket) => n * bucket.ids.length, 1),
    0
  )
  const available = new Set(candidates[0].map((c) => c.id))
  for (const list of cfg.firstSlotGroups) {
    if (!list.length || list.some((id) => !unassigned.delete(id)))
      throw new RangeError('First-slot groups must form a disjoint partition')
    const first = list.filter((id) => available.has(id))
    if (!first.length || !perChoice) continue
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
  // Register the shared lists before init without expanding any graphs.
  const deferredLists = slots.map(({ buckets }, i) =>
    i === 0 ? cfg.firstSlotGroups! : Array.from(buckets.values(), (b) => b.ids)
  )
  return {
    nodes: [],
    minimum,
    candidates,
    works: [],
    deferred,
    deferredLists,
    total,
  }
}
