import { type Assignment, instantiate, type Reply } from './instance.js'

declare function postMessage(reply: Reply, transfer?: Transferable[]): void

let instance: ReturnType<typeof instantiate> | undefined

onmessage = ({ data }: MessageEvent<Assignment>) => {
  let loaded = false
  try {
    if ('module' in data) {
      instance = instantiate(data.module)
      loaded = true
      instance.write(data.init)
      instance.wasm.init()
    }
    loaded = true
    const { wasm, read, write } = instance!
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
