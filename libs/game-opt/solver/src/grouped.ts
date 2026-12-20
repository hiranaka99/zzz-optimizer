import {
  computeCndRanges,
  prepareGroupedGraph,
  type Candidate,
  type Range,
} from '@genshin-optimizer/pando/engine'
import { buildCount, type CandidateGroup, type Work } from './common.js'
import type { SolverConfig } from './solver.js'

export function prepareGroups<ID extends string | number>(
  cfg: SolverConfig<ID>,
  groups: CandidateGroup<ID>[]
) {
  const { minimum } = cfg
  // Many partitions share the exact same ID list for a given slot and set.
  const slots = cfg.candidates.map((slot) => ({
    byId: new Map(slot.map((c) => [c.id, c])),
    buckets: new Map<readonly ID[], {
      items: Candidate<ID>[]
      ids: readonly ID[]
      ranges: Record<string, Range>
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
  const candidates = cfg.candidates.map((slot, i) =>
    slot.filter((c) => slots[i].eligible.has(c.id))
  )
  const global = prepareGroupedGraph(
    cfg.nodes,
    candidates,
    'q',
    minimum,
    cfg.groupReadKeys
  )
  const { nodes, forGroup } = global
  // Prune each shared (slot, set) list once, before expanding it into works.
  // An ID removed here may still be required in another, overlapping list.
  slots.forEach(({ buckets, eligible }, i) => {
    eligible.clear()
    const ranks = new Map(candidates[i].map(({ id }, index) => [id, index]))
    for (const bucket of buckets.values()) {
      if (bucket.items.length > cfg.topN) {
        const kept = global.pruneSlot(bucket.items, bucket.ranges, cfg.topN, ranks)
        if (kept !== bucket.items) {
          bucket.ids = kept.map((c) => c.id)
          bucket.ranges = computeCndRanges(kept)
        }
      }
      for (const id of bucket.ids) eligible.add(id)
    }
    candidates[i] = candidates[i].filter((c) => eligible.has(c.id))
  })
  const works: (Work<ID> & { upperBound: number })[] = []
  let total = 0
  for (const group of valid) {
    total += buildCount(group)
    const buckets = group.map((list, i) => slots[i].buckets.get(list)!)
    const slotRanges = buckets.map((bucket) => bucket.ranges)
    const graph = forGroup(slotRanges)
    const upperBound = graph.upperBound(slotRanges)
    if (upperBound === undefined) continue
    const ids = buckets.map((bucket) => bucket.ids)
    const work: Work<ID> & { upperBound: number } = {
      ids,
      count: buildCount(ids),
      upperBound,
    }
    if (graph.nodes !== nodes) work.nodes = graph.nodes
    works.push(work)
  }
  works.sort((a, b) => b.upperBound - a.upperBound)
  return { nodes, minimum, candidates, works, total }
}
