import type { Monotonicity, Range } from '@genshin-optimizer/pando/engine'
import { prune } from '@genshin-optimizer/pando/engine'
import { buildCount, type Candidate, splitThreshold } from './common.js'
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
    subwork.graphId !== undefined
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
      minimum,
      count,
    }
  const { cndRanges, monotonicities } = pruned
  return splitCandidates(candidates, cndRanges, monotonicities).map(
    (candidates) => {
      const count = buildCount(candidates)
      return { nodes, candidates, minimum, count }
    }
  )
}

function splitCandidates(
  candidates: Candidate[][],
  cndRanges: Record<string, Range>[],
  monotonicities: Map<string, Monotonicity>
): Candidate[][][] {
  const incomp: string[] = []
  for (const [k, m] of monotonicities) if (!m.inc && !m.dec) incomp.push(k)
  if (incomp.length) {
    for (let i = 0, len = cndRanges.length; i < len; i++) {
      const ranges = cndRanges[i]
      const s = incomp.find((s) => ranges[s] && ranges[s].min !== ranges[s].max)
      if (s === undefined) continue

      const groups = new Map<any, Candidate[]>()
      for (const c of candidates[i]) {
        const old = groups.get(c[s])
        if (old) old.push(c)
        else groups.set(c[s], [c])
      }
      // Split by the first axis by values of incomp `s`
      return [...groups.values()]
        .sort((a, b) => b.length - a.length) // smaller groups at the back
        .map((cnds) => withSlot(cnds, i, candidates))
    }
  }
  return splitMonotone(candidates, cndRanges, monotonicities)
}

function splitMonotone(
  candidates: Candidate[][],
  cndRanges: Record<string, Range>[],
  monotonicities: Map<string, Monotonicity>
): Candidate[][][] {
  const slot = candidates.reduce(
    (best, cnds, i, arr) => (arr[best].length < cnds.length ? i : best),
    0
  )
  // Give each varying stat the same scale, irrespective of its units.
  const weights: [string, number, number][] = []
  for (const [key, { inc, dec }] of monotonicities) {
    const range = cndRanges[slot][key]
    if (!range || inc === dec || range.max === range.min) continue
    const weight = ((inc ? 1 : -1) * Math.random()) / (range.max - range.min)
    weights.push([key, range.min, weight])
  }
  const vals = candidates[slot].map((c) => {
    let val = 0
    for (const [key, min, weight] of weights)
      val += ((c[key] ?? 0) - min) * weight
    return [c, val] as const
  })
  vals.sort((a, b) => a[1] - b[1]) // larger vals at the back
  // Split the slot (roughly) into four equal slots
  const chunkLen = Math.ceil(vals.length / 4)
  const chunks: Candidate[][][] = []
  for (let i = 0; i < vals.length; i += chunkLen) {
    const chunk = vals.slice(i, i + chunkLen).map(([c]) => c)
    chunks.push(withSlot(chunk, slot, candidates))
  }
  return chunks
}

function withSlot(
  cnds: Candidate[],
  slot: number,
  candidates: Candidate[][]
): Candidate[][] {
  candidates = [...candidates]
  candidates[slot] = cnds
  return candidates
}
