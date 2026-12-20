import {
  computeCndRanges,
  type NumTagFree,
  RangePlan,
} from '@genshin-optimizer/pando/engine'
import type { Candidate } from './common.js'

/** Estimate a candidate's marginal score with all other slots optimistic.
 * Normalize each output separately so filters use comparable units. These
 * priorities affect traversal only, never the cutoff or build scores. */
export function priorities(
  nodes: NumTagFree[],
  minimum: number[],
  candidates: Candidate[][],
  ranges = candidates.map(computeCndRanges)
) {
  const roots = nodes.slice(0, minimum.length)
  const plan = new RangePlan(roots, 'q')
  plan.prepare(ranges)
  const outputs = roots.map((node) => {
    const index = plan.indices.get(node)!
    const max = plan.maxs[index]
    return { index, max, width: max - plan.mins[index], mean: 0 }
  })
  const variance: number[] = []
  const choices = candidates.map((slot, i) => {
    if (slot.length === 1) {
      variance.push(0)
      return [0]
    }
    plan.prepare(ranges, i)
    for (const output of outputs) output.mean = 0
    let spread = 0
    const scores = slot.map((candidate, j) => {
      plan.evaluate(candidate)
      let score = 0
      for (let k = 0; k < outputs.length; ++k) {
        const { index, max, width, mean } = outputs[k]
        const change = (plan.maxs[index] - max) / width
        if (!Number.isFinite(change)) continue
        // Give the objective more weight than all filters combined. Sum
        // variances independently so opposing limits cannot cancel out.
        score += k ? change / outputs.length : change
        const delta = change - mean
        outputs[k].mean += delta / (j + 1)
        spread += delta * (change - outputs[k].mean)
      }
      return score
    })
    variance.push(spread / slot.length)
    return scores.map((_, j) => j).sort((a, b) => scores[b] - scores[a])
  })
  const slots = candidates
    .map((_, i) => i)
    .sort(
      (a, b) =>
        variance[b] - variance[a] || candidates[b].length - candidates[a].length
    )
  return { slots, choices }
}
