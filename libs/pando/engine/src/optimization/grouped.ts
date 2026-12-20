import { type NumTagFree, traverse } from '../node'
import type { Range } from '../util'
import { ArrayMap } from '../util'
import {
  type Candidate,
  dominance,
  pruneBranches,
  pruneRange,
  reaffine,
  State,
} from './prune'
import { RangePlan } from './ranges'
import type { SetBudget } from './setBudget'
import { interner, simplify } from './simplify'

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
 * a single eligible list, using directions valid for every use of its graph. */
export function prepareGroupedGraph<ID>(
  input: NumTagFree[],
  candidates: Candidate<ID>[][],
  cat: string,
  minimum: number[],
  groupReadKeys: readonly string[] = [],
  ranges?: SlotRanges,
  budget?: SetBudget
) {
  const global = new State(input, minimum, candidates, cat)
  if (ranges) global.cndRanges = ranges
  pruneBranches(global)
  const intern = interner<NumTagFree['op']>({ preserveOrder: true })
  const nodes = simplify(global.nodes, intern)
  // Filter once over the eligible union, before expanding any partitions.
  // Retain the original ranges and roots for the workers' rounding order.
  let feasible = candidates
  if (!ranges && minimum.length > 1) {
    const filter = new State(
      nodes,
      [Number.NEGATIVE_INFINITY, ...minimum.slice(1)],
      candidates,
      cat,
      global.tables
    )
    filter.cndRanges = global.cndRanges
    pruneRange(filter, 1)
    feasible = filter.candidates
  }

  function prepare(graph: NumTagFree[]) {
    const plan = new RangePlan(
      graph.slice(0, minimum.length),
      cat,
      global.tables,
      budget
    )
    const outputs = minimum.map((_, i) => plan.indices.get(graph[i])!)
    let pruneSlot: ReturnType<typeof dominance<ID>> | undefined
    return {
      nodes: graph,
      get pruneSlot() {
        if (!pruneSlot) {
          const state = new State(
            graph,
            minimum,
            candidates,
            cat,
            global.tables
          )
          state.cndRanges = global.cndRanges
          pruneSlot = dominance(state)
        }
        return pruneSlot
      },
      upperBound(slots: SlotRanges, slack = 0) {
        plan.prepare(slots)
        plan.evaluate()
        for (let i = 1; i < outputs.length; i++)
          if (plan.maxs[outputs[i]] < minimum[i]) return undefined
        const bound = plan.maxs[outputs[0]] + slack
        if (bound < minimum[0]) return undefined
        return Number.isNaN(bound) ? Number.POSITIVE_INFINITY : bound
      },
    }
  }
  const plans = new ArrayMap<NumTagFree, ReturnType<typeof prepare>>()
  function specialize(roots: NumTagFree[], ranges: SlotRanges) {
    const state = new State(roots, minimum, candidates, cat, global.tables)
    state.cndRanges = ranges
    pruneBranches(state)
    const graph = simplify(state.nodes, intern)
    return (plans.ref(graph).value ??= prepare(graph))
  }
  const base = prepare(nodes)
  plans.ref(nodes).value = base

  function partition(base: ReturnType<typeof prepare>, ranges: SlotRanges) {
    const { nodes } = base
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
    function forGroup(slots: SlotRanges, different?: [number, number]) {
      if (!active.size) return base
      if (different) {
        // The two slots cannot both supply any one set. Collapse their
        // count interval to [0,1] (or [1,1] with a fixed contributor).
        // Only specialization sees this relaxation, never leaf reads.
        const [a, b] = different
        slots = slots.slice()
        slots[a] = { ...slots[a] }
        slots[b] = { ...slots[b] }
        for (const key of active)
          if (slots[a][key] && slots[b][key])
            delete slots[slots[a][key].min ? b : a][key]
      }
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
      // Keep ordinary stats wide enough for all groups sharing the bonuses.
      const localRanges = ranges.map((slot, i) => {
        const local = { ...slot }
        for (const key of active) {
          if (slots[i][key]) local[key] = slots[i][key]
          else delete local[key]
        }
        return local
      })
      const graph = specialize(nodes, localRanges)
      cache.set(signature, graph)
      return graph
    }
    return { ranges, forGroup, objective: base.nodes[0] }
  }
  return {
    nodes,
    upperBound: base.upperBound,
    feasible,
    ...partition(base, global.cndRanges),
    forPartition(ranges: SlotRanges) {
      return partition(specialize(nodes, ranges), ranges)
    },
    get pruneSlot() {
      return base.pruneSlot
    },
  }
}
