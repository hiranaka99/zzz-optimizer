import { type NumTagFree, traverse } from '../node'
import type { Range } from '../util'
import { type Candidate, pruneBranches, State } from './prune'
import { RangePlan } from './ranges'
import { deduplicate } from './simplify'

type SlotRanges = Record<string, Range>[]

/** Fold branches over the eligible union. Dominance pruning must wait until
 * the worker knows which replacements are legal in its partition. */
export function prepareGroupedGraph<ID>(
  input: NumTagFree[],
  candidates: Candidate<ID>[][],
  cat: string,
  minimum: number[],
  groupReadKeys: readonly string[] = []
) {
  const global = new State(input, minimum, candidates, cat)
  pruneBranches(global, true)
  // Keep the original grouping of sums and products until the worker folds
  // the affine terms. Flattening before that step changes rounding.
  const nodes = deduplicate(global.nodes)

  function prepare(graph: NumTagFree[]) {
    const plan = new RangePlan(
      graph.slice(0, minimum.length),
      cat,
      global.tables
    )
    const outputs = minimum.map((_, i) => plan.indices.get(graph[i])!)
    return {
      nodes: graph,
      upperBound(slots: SlotRanges) {
        plan.prepare(slots)
        plan.evaluate()
        for (let i = 0; i < outputs.length; i++)
          if (plan.maxs[outputs[i]] < minimum[i]) return undefined
        const bound = plan.maxs[outputs[0]]
        return Number.isNaN(bound) ? Number.POSITIVE_INFINITY : bound
      },
    }
  }
  const base = prepare(nodes)
  const active = new Set<string>()
  traverse(nodes, (node, visit) => {
    if (node.op === 'read') {
      const key = node.tag[cat]!
      if (groupReadKeys.includes(key)) active.add(key)
    }
    node.br.forEach(visit)
    node.x.forEach(visit)
  })
  const cache = new Map<string, typeof base>()
  function forGroup(slots: SlotRanges) {
    if (!active.size) return base
    // Two rainbow slots can make a count variable while guaranteeing a
    // four-piece bonus. Share graphs only when both endpoints agree.
    let signature = ''
    for (const key of active) {
      let min = 0,
        max = 0
      for (const slot of slots) {
        const range = slot[key]
        if (!range) continue
        min += range.min
        max += range.max
      }
      signature += `,${min}:${max}`
    }
    const cached = cache.get(signature)
    if (cached) return cached
    const state = new State(nodes, minimum, candidates, cat, global.tables)
    // Keep ordinary stats wide enough for all groups sharing the bonuses.
    state.cndRanges = global.cndRanges.map((ranges, i) => {
      const local = { ...ranges }
      for (const key of active) {
        if (slots[i][key]) local[key] = slots[i][key]
        else delete local[key]
      }
      return local
    })
    pruneBranches(state, true)
    const graph = prepare(state.nodes)
    cache.set(signature, graph)
    return graph
  }
  return { nodes, forGroup }
}
