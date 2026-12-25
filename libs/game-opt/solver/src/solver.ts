import type {
  Candidate,
  NumTagFree,
  SetBudget,
} from '@genshin-optimizer/pando/engine'
import { prune } from '@genshin-optimizer/pando/engine'
import type { BuildResult, CandidateGroup, Progress, Work } from './common.js'
import { buildCount, buildOrder, minKeep } from './common.js'
import { type DispatchWork, prepareDispatch } from './dispatch.js'
import { prepareGroups } from './grouped.js'
import type { Command, Response } from './workerHandle.js'
import { acquireWorker, releaseWorker, WorkerLoadError } from './workerPool.js'

const reportInterval = 50 // (minimum) progress report interval for solver, in ms

export interface SolverConfig<ID> {
  nodes: NumTagFree[]
  minimum: number[]
  candidates: Candidate<ID>[][]
  topN: number
  numWorkers: number
  setProgress: (_: Progress) => void
  /** One list of eligible IDs per slot in each group. Omit for unrestricted work. */
  filter?: CandidateGroup<ID>[]
  /** Filter partitions an unrestricted search, whose arithmetic must be shared. */
  partitionedFilter?: boolean
  /** Disjoint partition of slot zero, which must be unrestricted in each filter group. */
  firstSlotGroups?: readonly (readonly ID[])[]
  /** Reads to specialize using their group ranges. */
  groupReadKeys?: readonly string[]
  /** One-hot set indicators contributed by at most six slots. */
  setBudget?: SetBudget
  /** Set IDs for filters containing a pair of distinct off-slots. */
  setIds?: ReadonlyMap<ID, number>
}

function validBudget<ID>(candidates: Candidate<ID>[][], { keys }: SetBudget) {
  if (keys.includes('id')) return false
  let contributing = 0
  for (const slot of candidates) {
    let active = false
    for (const c of slot) {
      let seen = false
      for (const key of keys) {
        const n = c[key] ?? 0
        if (n === 0) continue
        if (n !== 1 || seen) return false
        active = seen = true
      }
    }
    if (active && ++contributing > 6) return false
  }
  return true
}

type WorkerInfo = {
  builds: BuildResult<number>[]
  remaining: number
  threshold: number
  graphs: Set<number>
  loaded: boolean
  started: boolean
  idle: boolean
  stealPending: boolean
}

export class Solver<ID extends string | number> {
  topN: number
  optThreshold: number
  private bestBuilds: BuildResult<number>[] = []

  info = new Map<Worker, WorkerInfo>()
  private readonly idleWorkers = new Set<Worker>()
  private readonly graphs: NumTagFree[][] = []
  private works: DispatchWork[] = []
  private deferred: {
    count: number
    upperBound: number
    expand: (cutoff: number) => DispatchWork[]
  }[] = []
  private next = 0
  private nextDeferred = 0
  private starting = 0
  progress: Progress = {
    computed: 0,
    failed: 0,
    skipped: 0,
    remaining: 0,
    total: 0,
  }

  results: Promise<BuildResult<ID>[]>
  nextReport = Date.now()
  report: () => void
  finalize: (result: BuildResult<number>[]) => void = () => {}
  terminate: (reason: unknown) => void = () => {}

  constructor(cfg: SolverConfig<ID>) {
    const { progress } = this
    const { topN, numWorkers, setProgress } = cfg
    if (!Number.isSafeInteger(numWorkers) || numWorkers < 1)
      throw new RangeError('Worker count must be a positive integer')
    if (cfg.setBudget && !validBudget(cfg.candidates, cfg.setBudget)) {
      cfg = { ...cfg }
      delete cfg.setBudget
    }

    const preserveArithmetic = !!(cfg.firstSlotGroups || cfg.partitionedFilter)
    const {
      nodes,
      minimum,
      candidates: original,
      works,
      deferred,
      deferredLists,
      total,
    } = cfg.filter || cfg.firstSlotGroups
      ? prepareGroups(
          cfg,
          cfg.filter ?? [cfg.candidates.map((slot) => slot.map((c) => c.id))],
          preserveArithmetic
        )
      : prepareUnrestricted(cfg, buildOrder(cfg.candidates))
    let parallelism = 0
    for (const { count } of works) {
      progress.remaining += count
      // Large groups can be split and shared with idle workers.
      parallelism += Math.ceil(count / minKeep)
    }
    // Keep small unrestricted searches on one worker even after partitioning.
    // Otherwise all configurations can start before the first cutoff arrives.
    for (const { count } of deferred) progress.remaining += count
    if (deferred.length)
      parallelism = Math.max(
        cfg.filter?.length ?? 1,
        Math.ceil(progress.remaining / minKeep)
      )
    progress.total = total
    progress.skipped = progress.total - progress.remaining

    if (progress.remaining > Number.MAX_SAFE_INTEGER)
      // We use `remaining` to detect completion. Its accurate
      // bookkeeping is essential to ensure this actually halts.
      throw new Error('too many combinations')

    this.topN = topN
    this.optThreshold = minimum[0]
    this.report = () =>
      setProgress({ ...progress, best: this.bestBuilds[0]?.value })
    this.results = new Promise((res, rej) => {
      this.finalize = (result) => {
        this.releaseWorkers(true)
        res(
          result.map(({ ids, value }) => ({
            ids: ids.map((id, i) => original[i][id].id),
            value,
          }))
        )
      }
      this.terminate = (reason) => {
        this.releaseWorkers(false)
        rej(reason)
      }
    })
    if (!progress.remaining) {
      this.report()
      this.finalize([])
      return
    }

    const workerCount = Math.min(numWorkers, parallelism)
    this.starting = workerCount
    const { candidates, graphs, slotLists, makeQueue } = prepareDispatch(
      original,
      progress.remaining,
      workerCount,
      deferredLists
    )
    this.graphs = graphs
    this.works = makeQueue(works)
    this.deferred = deferred.map(({ count, upperBound, expand }) => ({
      count,
      upperBound,
      expand: (cutoff) => makeQueue(expand(cutoff), count),
    }))
    try {
      for (let i = 0; i < workerCount; i++) {
        const { worker, warm } = acquireWorker()
        const info: WorkerInfo = {
          builds: [],
          remaining: 0,
          threshold: this.optThreshold,
          graphs: new Set(),
          loaded: warm,
          started: false,
          idle: false,
          stealPending: false,
        }
        this.info.set(worker, info)
        worker.onerror = (event) => {
          event.preventDefault?.()
          const error = 'error' in event ? event.error : undefined
          const message = 'message' in event ? event.message : ''
          const detail = error ?? (message ? new Error(message) : undefined)
          this.terminate(
            info.loaded
              ? (detail ?? new Error('Worker failed'))
              : new WorkerLoadError(
                  detail instanceof Error
                    ? detail.message
                    : String(detail ?? 'Worker failed to load'),
                  detail ? { cause: detail } : undefined
                )
          )
        }
        worker.onmessageerror = () =>
          this.terminate(new Error('Could not decode worker message'))
        worker.onmessage = ({ data }) => {
          if (!this.info.has(worker)) return
          info.loaded = true
          try {
            this.onWorkerMsg(data, worker)
          } catch (e) {
            this.terminate(e)
          }
        }
        postMsg(worker, {
          ty: 'init',
          nodes,
          minimum,
          candidates,
          slotLists,
          topN,
          preserveArithmetic,
          setBudget: cfg.setBudget,
        })
      }
    } catch (e) {
      this.terminate(e)
    }
  }

  /** Ends early with the best builds that the workers have reported so far. */
  stop() {
    this.report()
    this.finalize(this.bestBuilds)
  }

  private releaseWorkers(success: boolean) {
    // Never let an outstanding reply cross the boundary between searches.
    for (const [worker, info] of this.info)
      releaseWorker(worker, success && info.idle && !info.stealPending)
    this.info.clear()
    this.works = []
    this.deferred = []
    this.graphs.length = 0
    this.idleWorkers.clear()
  }

  private pruneQueue() {
    while (
      this.nextDeferred < this.deferred.length &&
      this.deferred.at(-1)!.upperBound < this.optThreshold
    ) {
      const { count } = this.deferred.pop()!
      this.progress.skipped += count
      this.progress.remaining -= count
    }
    // The head advances in O(1). The weakest bounds are at the tail.
    while (
      this.next < this.works.length &&
      (this.works.at(-1)!.upperBound ?? Number.POSITIVE_INFINITY) <
        this.optThreshold
    ) {
      const { count } = this.works.pop()!
      this.progress.skipped += count
      this.progress.remaining -= count
    }
  }

  private distribute(works: DispatchWork[]) {
    // Multiple donors can respond before an idle worker finishes its share.
    this.works = this.works.slice(this.next).concat(works)
    this.next = 0
    this.works.sort(
      (a, b) =>
        (b.upperBound ?? Number.POSITIVE_INFINITY) -
        (a.upperBound ?? Number.POSITIVE_INFINITY)
    )
    this.pruneQueue()
    for (const worker of this.idleWorkers) {
      if (this.next === this.works.length) break
      this.idle(worker)
    }
  }

  idle(worker: Worker) {
    while (
      this.next === this.works.length &&
      this.nextDeferred < this.deferred.length
    ) {
      const group = this.deferred[this.nextDeferred++]
      this.works = group.expand(this.optThreshold)
      this.next = 0
      const skipped =
        group.count - this.works.reduce((sum, w) => sum + w.count, 0)
      this.progress.skipped += skipped
      this.progress.remaining -= skipped
    }
    if (this.next === this.works.length) {
      this.idleWorkers.add(worker)
      return
    }
    this.idleWorkers.delete(worker)
    const info = this.info.get(worker)!
    const quota = this.progress.remaining / (this.info.size + 0.5)
    // Keep the entire first wave small even if a warm worker finishes
    // more than one assignment before a cold peer's first reply.
    const limit = this.starting ? (this.info.size > 1 ? 1 : 8) : 256
    const giving: DispatchWork[] = []
    let count = 0
    while (this.next < this.works.length && giving.length < limit) {
      const work = this.works[this.next]
      if (count && count + work.count > quota) break
      giving.push(work)
      count += work.count
      this.next++
    }
    if (!info.started) this.starting--
    info.started = true
    info.idle = false
    info.remaining = count
    let graphs: Map<number, NumTagFree[]> | undefined
    for (const { graphId } of giving) {
      if (graphId === undefined || info.graphs.has(graphId)) continue
      info.graphs.add(graphId)
      graphs ??= new Map()
      graphs.set(graphId, this.graphs[graphId])
    }
    postMsg(worker, { ty: 'add', works: giving, ...(graphs && { graphs }) })
  }

  private requestWork() {
    if (!this.idleWorkers.size || !this.progress.remaining) return
    const maxKeep = Math.max(minKeep, this.progress.remaining / this.info.size)
    for (const [worker, info] of this.info) {
      if (info.stealPending || info.remaining <= maxKeep) continue
      info.stealPending = true
      postMsg(worker, { ty: 'work?', maxKeep })
    }
  }

  onWorkerMsg(msg: Response, worker: Worker) {
    switch (msg.ty) {
      case 'progress': {
        const progress = this.progress
        const info = this.info.get(worker)!
        progress.remaining -= msg.computed + msg.skipped
        progress.computed += msg.computed
        progress.failed += msg.failed
        progress.skipped += msg.skipped
        info.remaining = msg.remaining
        info.idle = msg.idle
        if (msg.builds) {
          info.builds = msg.builds as BuildResult<number>[]
          const local = info.builds[this.topN - 1]
          if (local) info.threshold = Math.max(info.threshold, local.value)
          this.bestBuilds = [...this.info.values()]
            .flatMap((i) => i.builds)
            .sort(compareDense)
            .slice(0, this.topN)
          const threshold = this.bestBuilds[this.topN - 1]?.value
          if (threshold > this.optThreshold) {
            this.optThreshold = threshold
            this.pruneQueue()
            for (const [w, peer] of this.info) {
              if (peer.threshold >= threshold) continue
              postMsg(w, { ty: 'config', threshold })
              peer.threshold = threshold
            }
          }
        }

        if (msg.idle && progress.remaining) this.idle(worker)
        this.requestWork()

        const now = Date.now()
        if (this.nextReport <= now || !progress.remaining) {
          this.nextReport = now + reportInterval
          this.report()
        }
        if (!progress.remaining) this.finalize(this.bestBuilds)
        break
      }
      case 'add': {
        const info = this.info.get(worker)!
        info.stealPending = false
        if (msg.works.length) {
          for (const work of msg.works) info.remaining -= work.count
          this.distribute(msg.works)
          if (!this.progress.remaining) {
            this.report()
            this.finalize(this.bestBuilds)
          }
          this.requestWork()
        }
        break
      }
      case 'err':
        this.terminate(`${msg.msg} (Worker Error)`)
    }
  }
}

function compareDense(a: BuildResult<number>, b: BuildResult<number>) {
  if (a.value !== b.value) return b.value - a.value
  for (let i = 0; i < a.ids.length; ++i)
    if (a.ids[i] !== b.ids[i]) return a.ids[i] - b.ids[i]
  return 0
}

function prepareUnrestricted<ID>(
  cfg: SolverConfig<ID>,
  order: ReturnType<typeof buildOrder<ID>>
) {
  const {
    nodes,
    minimum,
    candidates: pruned,
  } = prune(
    cfg.nodes,
    cfg.candidates,
    'q',
    cfg.minimum,
    cfg.topN,
    order.ranks,
    false,
    cfg.setBudget ? { cache: new WeakMap(), keepKeys: true } : undefined
  )
  // Workers derive their own tie ranks from the initialization payload.
  const candidates = order.restore(pruned)
  const ids = candidates.map((slot) => slot.map((c) => c.id))
  const count = buildCount(ids)
  const works: Work<ID>[] = count ? [{ ids, count }] : []
  return {
    nodes,
    minimum,
    candidates,
    works,
    deferred: [],
    deferredLists: undefined,
    total: buildCount(cfg.candidates),
  }
}

function postMsg(worker: Worker, msg: Command) {
  worker.postMessage(msg)
}
