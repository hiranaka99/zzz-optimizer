import {
  type AnyTagFree,
  computeCndRanges,
  prune,
  RangePlan,
  traverse,
} from '@genshin-optimizer/pando/engine'
import { buildCount, type Candidate, splitThreshold } from './common.js'
import { priorities } from './priority.js'
import type { Subwork, Worker } from './worker.js'

/** split `subwork` into smaller works, or only `prune` it if it is small enough */
export function splitSubwork(
  subwork: Subwork,
  worker: Worker
): Subwork | Subwork[] {
  const { progress, topN } = worker
  let { nodes, minimum, candidates } = subwork
  const pruned = prune(
    nodes,
    candidates,
    'q',
    minimum,
    topN,
    worker.order.ranks,
    // A child must keep the arithmetic used for its parent's bounds.
    worker.preserveArithmetic || !!subwork.ranges,
    {
      cache: worker.pruneCache,
      ranges: subwork.ranges,
      originalRanges: subwork.originalRanges,
    }
  )
  ;({ nodes, minimum, candidates } = pruned)
  const count = buildCount(candidates)
  progress.skipped += subwork.count - count
  progress.remaining -= subwork.count - count

  if (!count) return []
  if (count <= splitThreshold)
    return {
      nodes,
      candidates: worker.order.restore(candidates),
      ranges: pruned.cndRanges,
      minimum,
      count,
    }
  const { cndRanges } = pruned
  const roots = nodes.slice(0, minimum.length)
  const { slot, chunks } = splitCandidates(
    roots,
    minimum,
    candidates,
    cndRanges
  )
  const plan = new RangePlan(roots, 'q')
  const outputs = roots.map((n) => plan.indices.get(n)!)
  const children: Subwork[] = []
  for (const chunk of chunks) {
    const child = candidates.slice()
    child[slot] = chunk
    const count = buildCount(child)
    const ranges = cndRanges.slice()
    ranges[slot] = computeCndRanges(chunk)
    plan.prepare(ranges)
    if (outputs.some((index, i) => plan.maxs[index] < minimum[i])) {
      progress.skipped += count
      progress.remaining -= count
      continue
    }
    const bound = plan.maxs[outputs[0]]
    const upperBound = Number.isNaN(bound) ? Number.POSITIVE_INFINITY : bound
    children.push({
      nodes,
      candidates: child,
      minimum,
      count,
      upperBound,
      ranges,
      originalRanges: subwork.originalRanges,
    })
  }
  // Workers pop from the end. Never discard equal-bound children.
  return children.sort((a, b) => a.upperBound! - b.upperBound!)
}

function splitCandidates(
  nodes: Subwork['nodes'],
  minimum: number[],
  candidates: Candidate[][],
  ranges: ReturnType<typeof computeCndRanges>[]
) {
  // Fix low-cardinality selectors first so pruning can discard whole arms.
  // A continuous stat used in a threshold should not create hundreds of jobs.
  const selectors: AnyTagFree[] = []
  traverse(nodes, (node, visit) => {
    selectors.push(...node.br)
    node.x.forEach(visit)
  })
  const keys = new Set<string>()
  traverse(selectors, (node, visit) => {
    if (node.op === 'read') keys.add(node.tag['q']!)
    node.x.forEach(visit)
    node.br.forEach(visit)
  })
  for (const key of keys) {
    for (let slot = 0; slot < ranges.length; ++slot) {
      const range = ranges[slot][key]
      if (!range || range.min === range.max) continue
      const groups = new Map<number, Candidate[]>()
      for (const c of candidates[slot]) {
        const value = c[key] ?? 0
        let group = groups.get(value)
        if (!group) groups.set(value, (group = []))
        group.push(c)
        if (groups.size > 8) break
      }
      if (groups.size > 1 && groups.size <= 8)
        return { slot, chunks: [...groups.values()] }
    }
  }
  const { slots, choices } = priorities(nodes, minimum, candidates, ranges)
  const slot = slots[0]
  const order = choices[slot].reverse()
  const chunkSize = Math.ceil(order.length / 4)
  const chunks: Candidate[][] = []
  for (let i = 0; i < order.length; i += chunkSize)
    chunks.push(order.slice(i, i + chunkSize).map((j) => candidates[slot][j]))
  return { slot, chunks }
}
