import {
  WorkerLoadError,
  workerErrorReason,
} from '@genshin-optimizer/common/util'
import type { BuildResult, Progress } from '@genshin-optimizer/game-opt/solver'
import type { OptimizeResponse, StopRequest } from './coordinator.js'
import type { OptimizeRequest } from './request.js'

// Keep one coordinator per Optimize workspace. Its child workers are pooled
// by Solver. Terminating it also stops its children, even during synchronous
// preparation when it couldn't handle a cancellation message.
export class OptimizeRunner {
  private worker?: Worker
  private loaded = false
  private reject?: (error: unknown) => void
  private timeout?: ReturnType<typeof setTimeout>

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
    if (this.reject)
      this.worker?.postMessage({ ty: 'stop' } satisfies StopRequest)
  }

  run(request: OptimizeRequest, onProgress: (progress: Progress) => void) {
    if (this.reject) this.terminate()
    clearTimeout(this.timeout)
    return new Promise<BuildResult<string>[]>((resolve, reject) => {
      this.reject = reject
      let worker: Worker
      try {
        worker = this.worker ??= new Worker(
          new URL('./coordinator.ts', import.meta.url),
          { type: 'module' }
        )
      } catch (error) {
        this.terminate(error)
        return
      }
      worker.onerror = (event) =>
        this.terminate(workerErrorReason(event, this.loaded))
      worker.onmessageerror = () =>
        this.terminate(new Error('Could not decode search response'))
      worker.onmessage = ({ data }: MessageEvent<OptimizeResponse>) => {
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
