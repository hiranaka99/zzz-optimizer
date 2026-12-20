import {
  computeCndRanges,
  prepareGroupedGraph,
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
    ranges: new Map<readonly ID[], Record<string, Range>>(),
    eligible: new Set<ID>(),
  }))
  const valid = groups.filter((ids) => {
    if (ids.length !== slots.length || ids.some((list) => !list.length))
      return false
    ids.forEach((list, i) => {
      const { byId, ranges, eligible } = slots[i]
      if (ranges.has(list)) return
      const items = list.map((id) => {
        eligible.add(id)
        return byId.get(id)!
      })
      ranges.set(list, computeCndRanges(items))
    })
    return true
  })
  const candidates = cfg.candidates.map((slot, i) =>
    slot.filter((c) => slots[i].eligible.has(c.id))
  )
  const { nodes, forGroup } = prepareGroupedGraph(
    cfg.nodes,
    candidates,
    'q',
    minimum,
    cfg.groupReadKeys
  )
  const works: (Work<ID> & { upperBound: number })[] = []
  let total = 0
  for (const ids of valid) {
    const count = buildCount(ids)
    total += count
    const slotRanges = ids.map((list, i) => slots[i].ranges.get(list)!)
    const graph = forGroup(slotRanges)
    const upperBound = graph.upperBound(slotRanges)
    if (upperBound === undefined) continue
    const work: Work<ID> & { upperBound: number } = {
      ids,
      count,
      upperBound,
    }
    if (graph.nodes !== nodes) work.nodes = graph.nodes
    works.push(work)
  }
  works.sort((a, b) => b.upperBound - a.upperBound)
  return { nodes, minimum, candidates, works, total }
}
