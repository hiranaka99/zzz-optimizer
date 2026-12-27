import { type Assignment, instantiate, type Reply } from './instance.js'

declare function postMessage(reply: Reply, transfer?: Transferable[]): void

onmessage = ({ data }: MessageEvent<Assignment>) => {
  let loaded = false
  try {
    const { wasm, read, write } = instantiate(data.module)
    loaded = true
    write(data.init)
    wasm.init()
    write(data.work)
    wasm.add_work()
    for (;;) {
      const idle = !!wasm.step_slice(16384)
      const update = read()
      postMessage({ ty: 'progress', idle, update }, [update.buffer])
      if (idle) return
    }
  } catch (error) {
    postMessage({
      ty: 'err',
      msg: String(error),
      ...(!loaded && { load: true }),
    })
  }
}
