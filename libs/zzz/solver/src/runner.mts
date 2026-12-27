import {
  WorkerLoadError,
  workerErrorReason,
} from '@genshin-optimizer/common/util'
import type { BuildResult, Progress } from '@genshin-optimizer/game-opt/solver'
import type { OptimizeResponse, StopRequest } from './coordinator.js'
import type { OptimizeRequest } from './request.js'

export type SolverOptions = {
  /** Create a fresh coordinator that speaks the OptimizeRequest/StopRequest protocol. */
  experimentalBackend?: () => Worker
}

function createCoordinator() {
  return new Worker(new URL('./coordinator.ts', import.meta.url), {
    type: 'module',
  })
}

// Keep one coordinator per Optimize workspace. Its child workers are pooled
// by Solver. Terminating it also stops its children, even during synchronous
// preparation when it couldn't handle a cancellation message.
export class OptimizeRunner {
  private worker?: Worker
  private loaded = false
  private reject?: (error: unknown) => void
  private timeout?: ReturnType<typeof setTimeout>
  private readonly createWorker: () => Worker

  constructor({ experimentalBackend }: SolverOptions = {}) {
    this.createWorker = experimentalBackend ?? createCoordinator
  }

  terminate(error: unknown = 'cancelled') {
    clearTimeout(this.timeout)
    if (this.worker) {
      this.worker.onmessage =
        this.worker.onerror =
        this.worker.onmessageerror =
          null
      this.worker.terminate()
      this.worker = undefined
    }
    this.loaded = false
    this.reject?.(error)
    this.reject = undefined
  }

  /** Makes the run in progress resolve with its best builds so far. */
  stop() {
    if (!this.reject) return
    try {
      this.worker?.postMessage({ ty: 'stop' } satisfies StopRequest)
    } catch (error) {
      this.terminate(error)
    }
  }

  run(request: OptimizeRequest, onProgress: (progress: Progress) => void) {
    if (this.reject) this.terminate()
    clearTimeout(this.timeout)
    return new Promise<BuildResult<string>[]>((resolve, reject) => {
      this.reject = reject
      let worker: Worker
      try {
        worker = this.worker ??= this.createWorker()
      } catch (error) {
        this.terminate(
          new WorkerLoadError(
            error instanceof Error ? error.message : String(error),
            { cause: error }
          )
        )
        return
      }
      // Detaching listeners cannot retract an already queued callback.
      const fail = (error: unknown) => {
        if (this.worker === worker && (!this.reject || this.reject === reject))
          this.terminate(error)
      }
      worker.onerror = (event) => fail(workerErrorReason(event, this.loaded))
      worker.onmessageerror = () =>
        fail(new Error('Could not decode search response'))
      worker.onmessage = ({ data }: MessageEvent<OptimizeResponse>) => {
        if (this.reject !== reject) return
        this.loaded = true
        switch (data.ty) {
          case 'progress': {
            const { ty: _ty, ...progress } = data
            onProgress(progress)
            break
          }
          case 'result':
            worker.onmessage = null
            this.reject = undefined
            this.timeout = setTimeout(() => this.terminate(), 30_000)
            resolve(data.builds)
            break
          case 'err':
            this.terminate(
              data.load ? new WorkerLoadError(data.msg) : new Error(data.msg)
            )
        }
      }
      try {
        worker.postMessage(request)
      } catch (error) {
        this.terminate(error)
      }
    })
  }
}
