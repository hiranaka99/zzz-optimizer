// Exercise the real coordinator and nested worker_threads. Observe OS worker
// creation and compilation at their host boundaries, outside the Search protocol.
import '../wasm/coordinator.mjs'
const observe = (event: string) =>
  process
    .getBuiltinModule('node:worker_threads')
    .parentPort!.postMessage({ event })
const fault = process.env['ZZZ_WASM_TEST']
process.on('worker', (worker) => {
  observe('worker')
  // Simulate a child whose script has not started processing commands yet.
  if (fault === 'loading') worker.removeAllListeners('message')
  if (fault === 'stop') {
    const post = worker.postMessage.bind(worker)
    worker.postMessage = (data, transfer) => {
      if (data.ty === 'stop') throw new Error('Child unavailable')
      post(data, transfer)
    }
  }
  if (fault === 'script') worker.emit('error', new Error('Child unavailable'))
  let reported = false
  worker.prependListener('message', (data) => {
    if (fault === 'parallel' && !reported && data.ty === 'progress') {
      reported = true
      observe('scored')
    }
    if (data.ty === 'stopped') observe('stopped')
    if (fault === 'runtime') data.update = new Uint8Array()
    if (fault === 'late' && data.run > 1)
      worker.emit('message', {
        run: data.run - 1,
        ty: 'err',
        msg: 'Stale failure',
      })
  })
})
let firstCompile = true
const compile = WebAssembly.compile
WebAssembly.compile = async (bytes) => {
  observe('compile')
  if (firstCompile && (fault === 'pending' || fault === 'pending-failure')) {
    firstCompile = false
    const port = process.getBuiltinModule('node:worker_threads').parentPort!
    // Stop must resolve before the next Search releases compilation.
    await new Promise((resolve) => port.once('message', resolve))
    if (fault === 'pending-failure') {
      observe('failed')
      throw new Error('Compilation failed after Stop')
    }
    await new Promise((resolve) => port.once('message', resolve))
  }
  if (fault === 'compile') return compile(new Uint8Array())
  // A stale asset can be valid WASM with none of the required exports.
  if (fault === 'module')
    return compile(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]))
  return compile(bytes)
}
