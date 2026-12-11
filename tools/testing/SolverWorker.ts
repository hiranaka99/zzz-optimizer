import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { Worker as NodeWorker } from 'node:worker_threads'

// Run the coordinator's actual worker entry point, adapting only the Web Worker transport.
let workerSource: string
export class SolverWorker extends NodeWorker {
  onmessage?: (event: MessageEvent) => void

  constructor(url: URL) {
    // Vite serves files outside the app root under /@fs/ in jsdom.
    const entry = url.pathname.startsWith('/@fs/')
      ? 'file://' + url.pathname.slice('/@fs'.length)
      : url.href
    // esbuild needs Node's native typed arrays, even when the caller uses jsdom.
    workerSource ??=
      `
      const { parentPort } = require('node:worker_threads')
      globalThis.postMessage = data => parentPort.postMessage(data)
      globalThis.onmessage = undefined
      parentPort.on('message', data => globalThis.onmessage({ data }))
    ` +
      execFileSync(
        process.execPath,
        [
          '-p',
          "require('esbuild').buildSync({ entryPoints: [process.argv[1]], bundle: true, platform: 'node', write: false }).outputFiles[0].text",
          fileURLToPath(entry),
        ],
        { encoding: 'utf8' }
      )
    super(workerSource, { eval: true, execArgv: [] })
    this.on('message', (data) =>
      this.onmessage?.(new MessageEvent('message', { data }))
    )
  }
}
