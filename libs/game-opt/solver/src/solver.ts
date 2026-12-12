import type { Candidate, NumTagFree } from '@genshin-optimizer/pando/engine'
import { prune } from '@genshin-optimizer/pando/engine'
import type { BuildResult, CandidateGroup, Progress, Work } from './common.js'
import { buildCount, buildOrder, minKeep, splitThreshold } from './common.js'
import { prepareGroups } from './grouped.js'
import type { Command, ErrMsg, Response } from './workerHandle.js'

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
  /** Reads to specialize when their sum is fixed within a group. */
  groupReadKeys?: readonly string[]
}

type WorkerInfo<ID> = {
  builds: BuildResult<ID>[]
  remaining: number
  stealPending: boolean
}
type IdleWorkers = { ty: 'idle'; workers: Set<Worker>; works?: never }
type ExcessWorks = { ty: 'work'; workers?: never; works: Work[] }

export class Solver<ID extends string | number> {
  topN: number
  optThreshold: number
  private readonly order

  info = new Map<Worker, WorkerInfo<ID>>()
  state: IdleWorkers | ExcessWorks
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
  finalize: (result: BuildResult<ID>[]) => void = () => {}
  terminate: (reason: unknown) => void = () => {}

  constructor(cfg: SolverConfig<ID>) {
    const { progress } = this
    const { topN, numWorkers, setProgress } = cfg
    if (!Number.isSafeInteger(numWorkers) || numWorkers < 1)
      throw new RangeError('Worker count must be a positive integer')

    this.order = buildOrder(cfg.candidates)
    const { nodes, minimum, candidates, works, total } = cfg.filter
      ? prepareGroups(cfg, cfg.filter)
      : prepareUnrestricted(cfg, this.order)
    let parallelism = 0
    for (const { count } of works) {
      progress.remaining += count
      // Large groups can be split and shared with idle workers.
      parallelism += Math.ceil(count / splitThreshold)
    }
    progress.total = total
    progress.skipped = progress.total - progress.remaining

    if (progress.remaining > Number.MAX_SAFE_INTEGER)
      // We use `remaining` to detect completion. Its accurate
      // bookkeeping is essential to ensure this actually halts.
      throw new Error('too many combinations')

    this.topN = topN
    this.optThreshold = minimum[0]
    this.state = { ty: 'work', works }
    this.report = () => setProgress({ ...progress })
    this.results = new Promise((res, rej) => {
      this.finalize = (result) => {
        this.releaseWorkers()
        res(result)
      }
      this.terminate = (reason) => {
        this.releaseWorkers()
        rej(reason)
      }
    })
    if (!progress.remaining) {
      this.report()
      this.finalize([])
      return
    }

    const workerCount = Math.min(numWorkers, parallelism)
    try {
      for (let i = 0; i < workerCount; i++) {
        const worker = new Worker(
          new URL('./workerHandle.ts', import.meta.url),
          {
            type: 'module',
          }
        )
        this.info.set(worker, { builds: [], remaining: 0, stealPending: false })
        worker.onerror = (event) =>
          this.terminate(
            event.error ?? new Error(event.message || 'Worker failed')
          )
        worker.onmessageerror = () =>
          this.terminate(new Error('Could not decode worker message'))
        worker.onmessage = ({ data }) => {
          if (!this.info.has(worker)) return
          try {
            this.onWorkerMsg(data, worker)
          } catch (e) {
            this.terminate(e)
          }
        }
        postMsg(worker, { ty: 'init', nodes, minimum, candidates, topN })
      }
    } catch (e) {
      this.terminate(e)
    }
  }

  private releaseWorkers() {
    for (const worker of this.info.keys()) {
      worker.onmessage = null
      worker.onerror = null
      worker.onmessageerror = null
      worker.terminate()
    }
    this.info.clear()
    this.state = { ty: 'work', works: [] }
  }

  distribute(works: Work[]) {
    const { state } = this
    if (state.ty === 'work') {
      state.works.push(...works)
      return
    }

    for (const worker of state.workers)
      if (!this.give(works, worker)) return
      else state.workers.delete(worker)
    this.state = { ty: 'work', works }
  }

  idle(worker: Worker) {
    const { state } = this
    if (state.ty === 'idle') state.workers.add(worker)
    else if (!this.give(state.works, worker))
      this.state = { ty: 'idle', workers: new Set([worker]) }
  }

  private requestWork() {
    if (this.state.ty !== 'idle' || !this.progress.remaining) return
    const maxKeep = Math.max(minKeep, this.progress.remaining / this.info.size)
    for (const [worker, info] of this.info) {
      if (info.stealPending || info.remaining <= maxKeep) continue
      info.stealPending = true
      postMsg(worker, { ty: 'work?', maxKeep })
    }
  }

  /** returns whether some works are given (`false` implies empty `works`) */
  give(works: Work[], worker: Worker) {
    if (!works.length) return false
    let quota = this.progress.remaining / (this.info.size + 0.5)
    let giveLen = works.findIndex((w) => (quota -= w.count) < 0) + 1
    if (giveLen > 1) giveLen -= 1
    const giving = works.splice(0, giveLen || works.length)
    this.info.get(worker)!.remaining = giving.reduce((n, w) => n + w.count, 0)
    postMsg(worker, { ty: 'add', works: giving })
    return true
  }

  onWorkerMsg(msg: Response | ErrMsg, worker: Worker) {
    switch (msg.ty) {
      case 'progress': {
        const progress = this.progress
        const info = this.info.get(worker)!
        progress.remaining -= msg.computed + msg.skipped
        progress.computed += msg.computed
        progress.failed += msg.failed
        progress.skipped += msg.skipped
        info.builds = msg.builds as BuildResult<ID>[]
        info.remaining = msg.remaining

        // A stronger cutoff should reach the next assignment even when the
        // UI progress callback is throttled.
        const bestBuilds = [...this.info.values()].flatMap((i) => i.builds)
        bestBuilds.sort(this.order.compare)
        const threshold =
          bestBuilds[this.topN - 1]?.value ?? Number.NEGATIVE_INFINITY
        if (threshold > this.optThreshold) {
          this.optThreshold = threshold
          this.info.forEach((_, w) => postMsg(w, { ty: 'config', threshold }))
        }

        if (msg.idle && progress.remaining) this.idle(worker)
        this.requestWork()

        const now = Date.now()
        if (this.nextReport <= now || !progress.remaining) {
          this.nextReport = now + reportInterval
          this.report()
        }
        if (!progress.remaining) this.finalize(bestBuilds.slice(0, this.topN))
        break
      }
      case 'add': {
        const info = this.info.get(worker)!
        info.stealPending = false
        if (msg.works.length) {
          for (const work of msg.works) info.remaining -= work.count
          this.distribute(msg.works)
          this.requestWork()
        }
        break
      }
      case 'err':
        this.terminate(`${msg.msg} (Worker Error)`)
    }
  }
}

function prepareUnrestricted<ID>(
  cfg: SolverConfig<ID>,
  order: ReturnType<typeof buildOrder<ID>>
) {
  const {
    nodes,
    minimum,
    candidates: pruned,
  } = prune(cfg.nodes, cfg.candidates, 'q', cfg.minimum, cfg.topN, order.ranks)
  // Workers derive their own tie ranks from the initialization payload.
  const candidates = order.restore(pruned)
  const ids = candidates.map((slot) => slot.map((c) => c.id))
  const count = buildCount(ids)
  const works = count ? [{ ids, count }] : []
  return {
    nodes,
    minimum,
    candidates,
    works,
    total: buildCount(cfg.candidates),
  }
}

function postMsg(worker: Worker, msg: Command) {
  worker.postMessage(msg)
}
