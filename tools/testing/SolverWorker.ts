import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { Worker as NodeWorker } from 'node:worker_threads'

// Run both worker entry points, adapting only the Web Worker transport.
const sources = new Map<string, string>()
function workerSource(entry: string): string {
  const cached = sources.get(entry)
  if (cached) return cached
  // esbuild needs Node's native typed arrays, even when the caller uses jsdom.
  const source =
    `
      const { parentPort, Worker: Thread, workerData } = require('node:worker_threads')
      globalThis.postMessage = data => parentPort.postMessage(data)
      globalThis.onmessage = undefined
      parentPort.on('message', data => globalThis.onmessage({ data }))
      globalThis.Worker = class extends Thread {
        constructor(url) {
          if (!url.pathname.endsWith('/workerHandle.ts')) throw Error('Unexpected worker ' + url)
          super(workerData, { eval: true, execArgv: [] })
          this.on('message', data => this.onmessage?.({ data }))
          this.on('error', error => this.onerror?.({ error }))
        }
      }
    ` +
    execFileSync(
      process.execPath,
      [
        '-p',
        `require('esbuild').buildSync({
          entryPoints: [process.argv[1]], bundle: true, platform: 'node', write: false,
          define: { 'import.meta.url': JSON.stringify('file:///') }
        }).outputFiles[0].text`,
        fileURLToPath(entry),
      ],
      { encoding: 'utf8' }
    )
  sources.set(entry, source)
  return source
}

export class SolverWorker extends NodeWorker {
  onmessage?: (event: MessageEvent) => void

  constructor(url: URL) {
    // Vite serves files outside the app root under /@fs/ in jsdom.
    const entry = url.pathname.startsWith('/@fs/')
      ? 'file://' + url.pathname.slice('/@fs'.length)
      : url.href
    super(workerSource(entry), {
      eval: true,
      execArgv: [],
      workerData: url.pathname.endsWith('/coordinator.ts')
        ? workerSource(
            new URL('../../../game-opt/solver/src/workerHandle.ts', entry).href
          )
        : undefined,
    })
    this.on('message', (data) =>
      this.onmessage?.(new MessageEvent('message', { data }))
    )
  }
}
