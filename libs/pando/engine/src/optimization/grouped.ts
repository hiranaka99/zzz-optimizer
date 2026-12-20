import { type NumTagFree, traverse } from '../node'
import type { Range } from '../util'
import {
  type Candidate,
  dominance,
  pruneBranches,
  reaffine,
  State,
} from './prune'
import { RangePlan } from './ranges'
import { deduplicate } from './simplify'

type SlotRanges = Record<string, Range>[]

/** Choose affine columns and arithmetic order over the whole inventory.
 * Reassociating a product after its multiplier becomes fixed in a partition
 * can change a score by an ulp, breaking ties across partitions. */
export function normalizeGroupedInputs<ID>(
  nodes: NumTagFree[],
  candidates: Candidate<ID>[][],
  cat: string,
  minimum: number[]
) {
  const state = new State(nodes, minimum, candidates, cat)
  while (state.progress) {
    state.progress = false
    pruneBranches(state)
    reaffine(state, true)
  }
  state.simplify()
  return { nodes: state.nodes, candidates: state.candidates }
}

/** Fold branches over the eligible union. Only compare replacements within
 * a single eligible list, using directions valid for the entire union. */
export function prepareGroupedGraph<ID>(
  input: NumTagFree[],
  candidates: Candidate<ID>[][],
  cat: string,
  minimum: number[],
  groupReadKeys: readonly string[] = [],
  ranges?: SlotRanges
) {
  const global = new State(input, minimum, candidates, cat)
  if (ranges) global.cndRanges = ranges
  pruneBranches(global, true)
  // Keep the common arithmetic order when fixed branches disappear.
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
      let integer = true
      for (const slot of slots) {
        const range = slot[key]
        if (!range) continue
        min += range.min
        max += range.max
        if (!range.integer) integer = false
      }
      signature += `,${min}:${max}:${+integer}`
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
  let pruneSlot: ReturnType<typeof dominance<ID>> | undefined
  return {
    ...base,
    ranges: global.cndRanges,
    forGroup,
    get pruneSlot() {
      return (pruneSlot ??= dominance(global))
    },
  }
}
