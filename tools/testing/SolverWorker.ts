import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Worker as NodeWorker, workerData } from 'node:worker_threads'

// The bundled Node benchmark runs from the repository root.
const directory =
  workerData?.solverWorkerDirectory ??
  (typeof __dirname === 'string' ? __dirname : resolve('tools/testing'))
const sources = new Map<string, string>()
function workerSource(entry: string): string {
  const cached = sources.get(entry)
  if (cached) return cached
  // esbuild needs Node's native typed arrays, even when the caller uses jsdom.
  const source =
    `
      const { parentPort, workerData } = require('node:worker_threads')
      globalThis.postMessage = (data, transfer) => parentPort.postMessage(data, transfer)
      globalThis.onmessage = undefined
      parentPort.on('message', data => globalThis.onmessage({ data }))
      globalThis.Worker = require(workerData.solverWorkerDirectory + '/SolverWorker.ts').SolverWorker
    ` +
    execFileSync(
      process.execPath,
      [join(directory, 'bundleSolverWorker.mts'), fileURLToPath(entry)],
      { encoding: 'utf8' }
    )
  sources.set(entry, source)
  return source
}

export class SolverWorker extends NodeWorker {
  onmessage?: (event: MessageEvent) => void
  onerror?: (event: ErrorEvent) => void

  constructor(url: URL) {
    // Vite serves files outside the app root under /@fs/ in jsdom.
    const entry = url.pathname.startsWith('/@fs/')
      ? `file://${url.pathname.slice('/@fs'.length)}`
      : url.href
    super(workerSource(entry), {
      eval: true,
      execArgv: [],
      workerData: { solverWorkerDirectory: directory },
    })
    this.on('message', (data) =>
      this.onmessage?.(new MessageEvent('message', { data }))
    )
    this.on('error', (error) =>
      this.onerror?.(new ErrorEvent('error', { error, cancelable: true }))
    )
  }
}
