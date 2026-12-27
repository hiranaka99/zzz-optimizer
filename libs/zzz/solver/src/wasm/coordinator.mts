import type { OptimizeResponse, StopRequest } from '../coordinator.js'
import type { OptimizeRequest } from '../request.js'
import { decode, encode } from './codec.js'
import { type Assignment, instantiate, type Reply } from './instance.js'

declare function postMessage(response: OptimizeResponse): void

async function compile() {
  const url = new URL(
    '../../wasm/target/wasm32-unknown-unknown/release/zzz_search.wasm',
    import.meta.url
  )
  if (url.protocol === 'file:')
    return WebAssembly.compile(
      process.getBuiltinModule('node:fs').readFileSync(url)
    )
  const response = await fetch(url)
  if (!response.ok)
    throw new Error(`Could not load Search WASM (${response.status})`)
  return WebAssembly.compile(await response.arrayBuffer())
}

let compiled: Promise<WebAssembly.Module> | undefined
let stop: (() => void) | undefined
onmessage = async ({ data }: MessageEvent<OptimizeRequest | StopRequest>) => {
  if (data.ty === 'stop') {
    stop?.()
    return
  }
  let child: Worker | undefined
  function finish(response: OptimizeResponse) {
    stop = undefined
    child?.terminate()
    postMessage(response)
  }
  let loading = true
  try {
    const module = await (compiled ??= compile())
    const { wasm, read, write } = instantiate(module)
    loading = false
    const { names, bytes } = encode(data)
    write(bytes)
    if (!wasm.prepare()) throw new Error(new TextDecoder().decode(read()))
    const init = read()
    function report(done: boolean) {
      wasm.snapshot()
      const { progress, builds } = decode(read(), names)
      postMessage({ ty: 'progress', ...progress })
      if (done) finish({ ty: 'result', builds })
    }
    if (!wasm.next_assignment(0)) return report(true)
    const work = read()
    stop = () => report(true)
    loading = true
    child = new Worker(new URL('./child.mts', import.meta.url), {
      type: 'module',
    })
    child.onerror = (event) => {
      event.preventDefault?.()
      finish({
        ty: 'err',
        msg: event.message || String(event.error),
        load: true,
      })
    }
    child.onmessageerror = () =>
      finish({ ty: 'err', msg: 'Could not decode Search update' })
    child.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.ty === 'err') return finish(data)
      try {
        write(data.update)
        wasm.on_worker_progress(0)
        if (data.idle && wasm.next_assignment(0)) {
          const work = read()
          child!.postMessage({ work } satisfies Assignment, [work.buffer])
          report(false)
        } else report(data.idle)
      } catch (error) {
        finish({ ty: 'err', msg: String(error) })
      }
    }
    child.postMessage({ module, init, work } satisfies Assignment, [
      init.buffer,
      work.buffer,
    ])
  } catch (error) {
    finish({ ty: 'err', msg: String(error), ...(loading && { load: true }) })
  }
}
