import { constant, mapBottomUp, type NumTagFree, traverse } from '../node'
import type { Range } from '../util'
import { type Candidate, dominance, pruneBranches, State } from './prune'
import { RangePlan } from './ranges'
import { deduplicate } from './simplify'

type SlotRanges = Record<string, Range>[]

/** Fold branches over the eligible union. Only compare replacements within
 * a single eligible list, using directions valid for the entire union. */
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
  const active = new Map<string, number>()
  traverse(nodes, (node, visit) => {
    if (node.op === 'read') {
      const key = node.tag[cat]!
      if (groupReadKeys.includes(key)) active.set(key, 0)
    }
    node.br.forEach(visit)
    node.x.forEach(visit)
  })
  const cache = new Map<string, typeof base>()
  function forGroup(slots: SlotRanges) {
    if (!active.size) return base
    // Only the fixed read totals may vary from the global pass. Keep ranges
    // for other stats wide enough for all partitions with the same bonuses.
    let signature = ''
    for (const key of active.keys()) {
      let total = 0
      for (const slot of slots) {
        const range = slot[key]
        if (!range) continue
        if (range.min !== range.max) return base
        total += range.min
      }
      active.set(key, total)
      signature += `,${total}`
    }
    const cached = cache.get(signature)
    if (cached) return cached
    const specialized = mapBottomUp(nodes, (node) => {
      if (node.op !== 'read') return node
      const value = active.get(node.tag[cat]!)
      return value === undefined ? node : constant(value)
    })
    const state = new State(
      specialized,
      minimum,
      candidates,
      cat,
      global.tables
    )
    state.cndRanges = global.cndRanges
    pruneBranches(state, true)
    const graph = prepare(state.nodes)
    cache.set(signature, graph)
    return graph
  }
  let pruneSlot: ReturnType<typeof dominance<ID>> | undefined
  return {
    nodes,
    forGroup,
    get pruneSlot() {
      return (pruneSlot ??= dominance(global))
    },
  }
}
