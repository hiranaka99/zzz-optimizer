import type {
  NumTagFree,
  PruneCache,
  Range,
  SetBudget,
} from '@genshin-optimizer/pando/engine'
import type { BuildResult, Candidate, Progress } from './common.js'
import { buildOrder, minKeep } from './common.js'
import {
  type DispatchWork,
  partition,
  type QueuedWork,
  splitProduct,
} from './dispatch.js'
import { type Evaluator, evaluate } from './evaluation.js'
import { splitSubwork } from './split.js'

export interface WorkerConfig {
  setBudget?: SetBudget | undefined
  slotLists?: number[][][]
  preserveArithmetic?: boolean
  nodes: NumTagFree[]
  minimum: number[]
  candidates: Candidate[][]
  topN: number
}

type WorkMetadata = Omit<QueuedWork, 'ids'>

function metadata({
  different,
  graphId,
  originalRanges,
  upperBound,
  count,
}: WorkMetadata): WorkMetadata {
  return { graphId, originalRanges, upperBound, count, different }
}

export type Subwork = WorkMetadata & {
  ranges?: Record<string, Range>[]
  nodes: NumTagFree[]
  minimum: number[]
  candidates: Candidate[][]
}

export class Worker {
  readonly setBudget: SetBudget | undefined
  readonly preserveArithmetic: boolean
  nodes: NumTagFree[]
  minimum: number[]
  candidates: Candidate[][]
  topN: number

  private subworks: (DispatchWork | Subwork)[] = []
  builds: BuildResult[] = []
  private buildsChanged = false
  readonly order
  readonly pruneCache: PruneCache<Candidate['id']> = new WeakMap()
  private readonly resolvedSlots
  private readonly slotLists
  private readonly evaluators = new Map<string, Evaluator>()
  private readonly graphs = new Map<number, NumTagFree[]>()

  progress: Progress = {
    computed: 0,
    failed: 0,
    skipped: 0,
    remaining: 0,
    total: 0,
  }

  constructor(cfg: WorkerConfig) {
    this.setBudget = cfg.setBudget
    this.slotLists = cfg.slotLists
    this.preserveArithmetic = cfg.preserveArithmetic ?? false
    this.order = buildOrder(cfg.candidates)
    this.resolvedSlots = cfg.candidates.map(
      () => new WeakMap<readonly Candidate['id'][], Candidate[]>()
    )
    this.nodes = cfg.nodes
    this.minimum = cfg.minimum
    this.candidates = cfg.candidates
    this.topN = cfg.topN
  }

  add(works: DispatchWork[], graphs?: Map<number, NumTagFree[]>): void {
    if (graphs) for (const [id, nodes] of graphs) this.graphs.set(id, nodes)
    const batch: (DispatchWork | Subwork)[] = []
    for (let i = works.length - 1; i >= 0; --i) {
      const work = works[i]
      if (work.upperBound !== undefined && work.upperBound < this.minimum[0]) {
        this.progress.skipped += work.count
        continue
      }
      this.progress.remaining += work.count
      batch.push(work)
    }
    this.subworks = this.subworks.length ? batch.concat(this.subworks) : batch
  }

  private slotIds(list: DispatchWork['ids'][number], slot: number) {
    return typeof list === 'number' ? this.slotLists![slot][list] : list
  }

  private resolve(work: DispatchWork | Subwork): Subwork {
    if ('candidates' in work) return work
    return {
      ...metadata(work),
      nodes:
        work.graphId === undefined
          ? this.nodes
          : this.graphs.get(work.graphId)!,
      minimum: this.minimum,
      candidates: work.ids.map((list, slot) => {
        const ids = this.slotIds(list, slot)
        const cache = this.resolvedSlots[slot]
        let items = cache.get(ids)
        if (!items) {
          items = ids.map(
            (id) => this.candidates[slot][this.order.ranks[slot].get(id)!]
          )
          cache.set(ids, items)
        }
        return items
      }),
    }
  }

  private skipDead(work: DispatchWork | Subwork) {
    if (work.upperBound === undefined || !(work.upperBound < this.minimum[0]))
      return false
    this.progress.skipped += work.count
    this.progress.remaining -= work.count
    return true
  }

  steal(maxKeep: number): QueuedWork[] {
    const keep = Math.max(maxKeep, minKeep)
    let quota = this.progress.remaining - Math.floor(keep)
    const donations: QueuedWork[] = []
    let taken = 0
    const retained: QueuedWork[] = []
    while (quota > 0) {
      const next = this.subworks[taken]
      if (this.skipDead(next)) {
        quota -= next.count
        ++taken
        continue
      }
      const work: QueuedWork =
        'ids' in next
          ? { ...next, ids: next.ids.map((list, i) => this.slotIds(list, i)) }
          : {
              ids: next.candidates.map((slot) => slot.map((c) => c.id)),
              ...metadata(next),
            }
      if (quota < keep && quota < work.count) {
        const [give, rest] = splitProduct(work, quota / work.count, Math.floor)
        if (!give.count) break
        retained.push(rest)
        donations.push(give)
        this.progress.remaining -= give.count
      } else {
        const chunks: QueuedWork[] = []
        partition(work, Math.ceil(work.count / keep), chunks)
        for (const chunk of chunks) {
          if (chunk.count > quota) {
            retained.push(chunk)
            continue
          }
          donations.push(chunk)
          this.progress.remaining -= chunk.count
          quota -= chunk.count
        }
      }
      ++taken
      if (retained.length) break
    }
    if (taken) this.subworks = [...retained, ...this.subworks.slice(taken)]
    return donations
  }

  hasWork(): boolean {
    return !!this.subworks.length
  }

  compute(): void {
    const next = this.subworks.pop()
    if (!next) return
    // The local or broadcast cutoff may have advanced since dispatch.
    if (this.skipDead(next)) return
    const resolved = this.resolve(next)
    resolved.minimum[0] = this.minimum[0]
    const subwork = splitSubwork(resolved, this)
    if (Array.isArray(subwork)) {
      for (const part of subwork) {
        part.graphId = next.graphId
        part.upperBound ??= next.upperBound
        this.subworks.push(part)
      }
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
      this.evaluators,
      subwork.ranges,
      this.setBudget,
      subwork.different
    )
    progress.computed += count - skipped
    progress.skipped += skipped
    progress.failed += failed
    progress.remaining -= count
    if (!results.length) return
    const ranked = this.builds.concat(results).sort(this.order.compare)
    if (ranked.length > topN) ranked.length = topN
    if (ranked.some((build, i) => build !== this.builds[i])) {
      this.builds = ranked
      this.buildsChanged = true
    }
    if (this.builds.length === topN)
      this.minimum[0] = Math.max(this.minimum[0], this.builds[topN - 1].value)
  }

  setOptThreshold(threshold: number): void {
    if (!(threshold > this.minimum[0])) return
    this.minimum[0] = threshold
    if (this.builds.length && this.builds.at(-1)!.value < threshold) {
      this.builds = this.builds.filter((b) => b.value >= threshold)
      this.buildsChanged = true
    }
  }

  resetProgress(): { builds?: BuildResult[] } & Progress {
    const { progress, builds } = this
    const out: Progress & { builds?: BuildResult[] } = { ...progress }
    if (this.buildsChanged) out.builds = builds
    this.buildsChanged = false
    progress.computed = 0
    progress.failed = 0
    progress.skipped = 0
    return out
  }
}
