import type { NumTagFree } from '@genshin-optimizer/pando/engine'
import type { BuildResult, Candidate, Progress, Work } from './common.js'
import { minKeep } from './common.js'
import { type Evaluator, evaluate } from './evaluation.js'
import { splitSubwork } from './split.js'

export interface WorkerConfig {
  nodes: NumTagFree[]
  minimum: number[]
  candidates: Candidate[][]
  topN: number
}

export type Subwork = {
  nodes: NumTagFree[]
  minimum: number[]
  candidates: Candidate[][]
  count: number
}

export class Worker {
  nodes: NumTagFree[]
  minimum: number[]
  candidates: Map<Candidate['id'], Candidate>[]
  topN: number

  subworks: Subwork[] = []
  builds: BuildResult[] = []
  private readonly evaluators = new Map<string, Evaluator>()

  progress: Progress = {
    computed: 0,
    failed: 0,
    skipped: 0,
    remaining: 0,
    total: 0,
  }

  constructor(cfg: WorkerConfig) {
    this.nodes = cfg.nodes
    this.minimum = cfg.minimum
    this.candidates = cfg.candidates.map(
      (cnds) => new Map(cnds.map((c) => [c.id, c]))
    )
    this.topN = cfg.topN
  }

  add(works: Work[]): void {
    const { subworks, progress, candidates } = this
    works.forEach((w) => (progress.remaining += w.count))
    subworks.unshift(
      ...works.map(({ ids, count }) => ({
        nodes: this.nodes,
        minimum: this.minimum,
        candidates: ids.map((ids, slot) =>
          ids.map((id) => candidates[slot].get(id)!)
        ),
        count,
      }))
    )
  }

  steal(maxKeep: number): Work[] {
    const { subworks, progress } = this
    let quota = progress.remaining - Math.max(Math.floor(maxKeep), minKeep)
    if (quota <= 0) return []
    let whole = 0
    while (subworks[whole].count <= quota) quota -= subworks[whole++].count
    const stealing = subworks.splice(0, whole)

    // Divide the next Cartesian product along its widest slot. This works
    // even for a single group below the normal evaluation split threshold.
    if (quota > 0) {
      const next = subworks[0]
      const slot = next.candidates.reduce(
        (best, c, i, slots) => (c.length > slots[best].length ? i : best),
        0
      )
      const choices = next.candidates[slot]
      const perChoice = next.count / choices.length
      const take = Math.floor(quota / perChoice)
      if (take) {
        const candidates = [...next.candidates]
        candidates[slot] = choices.slice(0, take)
        const count = take * perChoice
        stealing.push({ ...next, candidates, count })
        next.candidates[slot] = choices.slice(take)
        next.count -= count
      }
    }
    for (const work of stealing) progress.remaining -= work.count
    return stealing.map(({ candidates, count }) => ({
      ids: candidates.map((cnds) => cnds.map((c) => c.id)),
      count,
    }))
  }

  hasWork(): boolean {
    return !!this.subworks.length
  }

  compute(): void {
    const next = this.subworks.pop()
    if (!next) return
    next.minimum[0] = this.minimum[0]
    const subwork = splitSubwork(next, this)
    if (Array.isArray(subwork)) {
      this.subworks.push(...subwork)
      return
    }

    const { progress, topN } = this
    const { nodes, minimum, candidates, count } = subwork

    const { failed, skipped, results } = evaluate(
      nodes,
      minimum,
      candidates,
      topN,
      this.minimum[0],
      this.evaluators
    )
    progress.computed += count - skipped
    progress.skipped += skipped
    progress.failed += failed
    progress.remaining -= count
    this.builds.push(...results)
    this.builds.sort((a, b) => b.value - a.value).splice(topN)
    if (this.builds.length === topN)
      this.minimum[0] = Math.max(this.minimum[0], this.builds[topN - 1].value)
  }

  setOptThreshold(threshold: number): void {
    if (!(threshold > this.minimum[0])) return
    this.minimum[0] = threshold
    this.builds = this.builds.filter((b) => b.value >= threshold)
  }

  resetProgress(): { builds: BuildResult[] } & Progress {
    const { progress, builds } = this
    const out = { builds: [...builds], ...progress }
    progress.computed = 0
    progress.failed = 0
    progress.skipped = 0
    return out
  }
}
