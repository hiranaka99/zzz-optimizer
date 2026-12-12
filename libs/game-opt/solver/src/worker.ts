import type { NumTagFree } from '@genshin-optimizer/pando/engine'
import type { BuildResult, Candidate, Progress, Work } from './common.js'
import { splitThreshold } from './common.js'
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
    if (subworks.length === works.length) this.spreadSubworks()
  }

  steal(maxKeep: number): Work[] {
    const { subworks, progress } = this
    maxKeep = Math.floor(Math.max(maxKeep, splitThreshold))
    let quota = progress.remaining - maxKeep // steal a little more than this
    if (quota <= 0) return []

    const stealLen = subworks.findIndex((w) => (quota -= w.count) <= 0) + 1
    const stealing = subworks.splice(0, stealLen || subworks.length)
    progress.remaining = maxKeep + quota
    return stealing.map(({ candidates, count }) => ({
      ids: candidates.map((cnds) => cnds.map((c) => c.id)),
      count,
    }))
  }

  hasWork(): boolean {
    return !!this.subworks.length
  }

  compute(): void {
    const subwork = this.subworks.pop()
    if (!subwork) return
    this.spreadSubworks()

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

  /** Ensure the last subwork is smaller than `splitThreshold` */
  spreadSubworks(): void {
    const { subworks, minimum } = this
    while (subworks.length) {
      const subwork = subworks.pop()!
      subwork.minimum[0] = minimum[0] // in case the threshold was updated
      const splitted = splitSubwork(subwork, this)
      if (Array.isArray(splitted)) subworks.push(...splitted)
      else {
        subworks.push(splitted)
        return
      }
    }
  }
}
