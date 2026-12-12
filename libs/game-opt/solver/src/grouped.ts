import {
  constant,
  mapBottomUp,
  type NumTagFree,
  pruneBranches,
  type Range,
  State,
  simplify,
  traverse,
} from '@genshin-optimizer/pando/engine'
import { buildCount, type CandidateGroup, type Work } from './common.js'
import type { SolverConfig } from './solver.js'

export function prepareGroups<ID extends string | number>(
  cfg: SolverConfig<ID>,
  groups: CandidateGroup<ID>[]
) {
  const { minimum } = cfg
  const lists = cfg.candidates.map(() => new Set<readonly ID[]>())
  const valid = groups.filter((ids) => {
    if (ids.length !== lists.length || ids.some((list) => !list.length))
      return false
    ids.forEach((list, i) => lists[i].add(list))
    return true
  })
  const candidates = cfg.candidates.map((slot, i) => {
    const eligible = new Set<ID>()
    for (const list of lists[i]) for (const id of list) eligible.add(id)
    return slot.filter((c) => eligible.has(c.id))
  })
  // A better candidate may be illegal in another partition. Only fold
  // branches over the union, leaving dominance pruning to the workers.
  const global = new State(cfg.nodes, minimum, candidates, 'q')
  pruneBranches(global)
  const nodes = simplify(global.nodes)
  const graphFor = groupGraphs(nodes, global.cndRanges, cfg.groupReadKeys)
  const slots = candidates.map((slot) => {
    const byId = new Map(slot.map((c) => [c.id, c]))
    const cache = new Map<readonly ID[], Record<string, Range>>()
    return (ids: readonly ID[]) => {
      let ranges = cache.get(ids)
      if (!ranges) {
        const items = ids.map((id) => byId.get(id)!)
        ranges = new State([], [], [items], 'q').cndRanges[0]
        cache.set(ids, ranges)
      }
      return ranges
    }
  })
  const works: (Work & { upperBound: number })[] = []
  let total = 0
  for (const ids of valid) {
    const count = buildCount(ids)
    total += count
    const slotRanges = ids.map((list, i) => slots[i](list))
    const graph = graphFor(slotRanges)
    const state = new State(graph, minimum, candidates, 'q')
    state.cndRanges = slotRanges
    const ranges = state.nodeRanges
    if (minimum.some((m, i) => ranges.get(graph[i])!.max < m)) continue
    const upperBound = ranges.get(graph[0])!.max
    const work: Work = { ids, count }
    if (graph !== nodes) work.nodes = graph
    works.push({
      ...work,
      upperBound: Number.isNaN(upperBound)
        ? Number.POSITIVE_INFINITY
        : upperBound,
    })
  }
  works.sort((a, b) => b.upperBound - a.upperBound)
  return { nodes, minimum, candidates, works, total }
}

function groupGraphs(
  nodes: NumTagFree[],
  globalRanges: Record<string, Range>[],
  keys: readonly string[] = []
) {
  const active = new Set<string>()
  traverse(nodes, (node, visit) => {
    if (node.op === 'read' && keys.includes(node.tag['q']!))
      active.add(node.tag['q']!)
    node.br.forEach(visit)
    node.x.forEach(visit)
  })
  if (!active.size) return () => nodes

  const cache = new Map<string, NumTagFree[]>()
  return (slots: Record<string, Range>[]) => {
    const fixed = new Map<string, number>()
    for (const key of active) {
      let total = 0
      for (const slot of slots) {
        const range = slot[key]
        if (!range) continue
        if (range.min !== range.max) return nodes
        total += range.min
      }
      fixed.set(key, total)
    }
    const signature = [...fixed.values()].join(',')
    let graph = cache.get(signature)
    if (!graph) {
      const specialized = mapBottomUp(nodes, (node) => {
        if (node.op !== 'read') return node
        const value = fixed.get(node.tag['q']!)
        return value === undefined ? node : constant(value)
      })
      // Other stats vary across partitions. Prune them only against the union.
      const state = new State(specialized, [], [], 'q')
      state.cndRanges = globalRanges
      pruneBranches(state)
      graph = state.nodes
      cache.set(signature, graph)
    }
    return graph
  }
}
