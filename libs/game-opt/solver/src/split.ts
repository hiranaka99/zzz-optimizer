import {
  computeCndRanges,
  prune,
  RangePlan,
  traverse,
} from '@genshin-optimizer/pando/engine'
import {
  buildCount,
  type Candidate,
  eligibleCount,
  splitThreshold,
} from './common.js'
import { priorities } from './priority.js'
import type { Subwork, Worker } from './worker.js'

/** split `subwork` into smaller works, or only `prune` it if it is small enough */
export function splitSubwork(
  subwork: Subwork,
  worker: Worker
): Subwork | Subwork[] {
  const { progress, topN } = worker
  const { different } = subwork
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
      preserveSlots: different,
      keepKeys: !!worker.setBudget,
      ranges: subwork.ranges,
      originalRanges: subwork.originalRanges,
    }
  )
  ;({ nodes, minimum, candidates } = pruned)
  const count = eligibleCount(candidates, different, (c) => c['$set'])
  progress.skipped += subwork.count - count
  progress.remaining -= subwork.count - count

  if (!count) return []
  if (
    count <= splitThreshold &&
    (!different || buildCount(candidates) <= splitThreshold)
  )
    return {
      different,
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
  const plan = new RangePlan(roots, 'q', undefined, worker.setBudget)
  const outputs = roots.map((n) => plan.indices.get(n)!)
  const children: Subwork[] = []
  for (const chunk of chunks) {
    const child = candidates.slice()
    child[slot] = chunk
    const count = eligibleCount(child, different, (c) => c['$set'])
    if (!count) continue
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
      different,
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
  // Only pre-split a discrete selector when fixing it resolves the branch.
  // Reads buried in a stat formula, or set flags contributed by several
  // rainbow slots, can remain variable even after fixing one slot.
  const keys = new Set<string>()
  traverse(nodes, (node, visit) => {
    if (node.br.length) {
      const inputs = node.br.filter((x) => x.op !== 'const')
      if (inputs.length === 1 && inputs[0].op === 'read')
        keys.add(inputs[0].tag['q']!)
    }
    node.x.forEach(visit)
    node.br.forEach(visit)
  })
  for (const key of keys) {
    const varying = ranges.flatMap((slot, i) =>
      slot[key] && slot[key].min !== slot[key].max ? [i] : []
    )
    if (varying.length === 1) {
      const slot = varying[0]
      if (!ranges[slot][key].integer) continue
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
