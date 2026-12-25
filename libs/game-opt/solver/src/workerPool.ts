const idleTimeout = 30_000
const idle = new Map<Worker, ReturnType<typeof setTimeout>>()

export class WorkerLoadError extends Error {
  override name = 'WorkerLoadError'
}

export function acquireWorker(): { worker: Worker; warm: boolean } {
  for (const [worker, timer] of idle) {
    clearTimeout(timer)
    idle.delete(worker)
    return { worker, warm: true }
  }
  return {
    worker: new Worker(new URL('./workerHandle.ts', import.meta.url), {
      type: 'module',
    }),
    warm: false,
  }
}

export function releaseWorker(worker: Worker, reusable: boolean) {
  worker.onmessage = null
  worker.onerror = null
  worker.onmessageerror = null
  if (!reusable) {
    worker.terminate()
    return
  }
  const dispose = () => {
    clearTimeout(idle.get(worker))
    idle.delete(worker)
    worker.terminate()
  }
  worker.onerror = dispose
  worker.onmessageerror = dispose
  idle.set(worker, setTimeout(dispose, idleTimeout))
}
