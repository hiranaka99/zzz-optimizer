import { type Command, instantiate, type Reply } from './instance.js'

declare function postMessage(reply: Reply, transfer?: Transferable[]): void

let instance: ReturnType<typeof instantiate> | undefined
let run = 0

// Alternate ports so even hosts that drain one port in batches yield to
// cutoff, steal and stop. Nested browser timers would incur clamping.
const { port1, port2 } = new MessageChannel()
let next = port1
port1.onmessage = port2.onmessage = ({ data }: MessageEvent<number>) => {
  if (data !== run) return
  try {
    step()
  } catch (error) {
    postMessage({ run, ty: 'err', msg: String(error) })
  }
}

function step() {
  const { wasm, read } = instance!
  // Check the deadline between bounded chunks. Aggregate in Rust so a
  // cheap graph doesn't produce thousands of tiny transferable buffers.
  const deadline = performance.now() + 6
  let idle = false
  for (let i = 0; i < 256; i++) {
    idle = !!wasm.step_slice(256)
    if (idle || performance.now() >= deadline) break
  }
  wasm.flush()
  const update = read()
  postMessage({ run, ty: 'progress', update }, [update.buffer])
  if (!idle) {
    next.postMessage(run)
    next = next === port1 ? port2 : port1
  }
}

onmessage = ({ data }: MessageEvent<Command>) => {
  let loading = false
  try {
    if (data.ty === 'work' && data.start) {
      run = data.run
      loading = true
      instance ??= instantiate(data.start.module)
      loading = false
      instance.write(data.start.init)
      instance.wasm.init()
    }
    if (data.run !== run) return
    const { wasm, read, write } = instance!
    switch (data.ty) {
      case 'work':
        write(data.work)
        wasm.add_work()
        step()
        break
      case 'cutoff':
        wasm.raise_cutoff(data.value)
        break
      case 'steal': {
        wasm.steal()
        const update = read()
        postMessage({ run, ty: 'stolen', update }, [update.buffer])
        break
      }
      case 'stop':
        postMessage({ run, ty: 'stopped' })
        run = 0
    }
  } catch (error) {
    postMessage({
      run,
      ty: 'err',
      msg: String(error),
      ...(loading && { load: true }),
    })
  }
}

// A command that fails structured cloning never reaches onmessage.
globalThis.onmessageerror = () => {
  throw new Error('Could not decode Search command')
}
