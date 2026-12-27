type Exports = {
  memory: WebAssembly.Memory
  reserve(size: number): number
  pointer(): number
  length(): number
  prepare(workers: number): number
  cutoff(): number
  finished(): number
  stop(): void
  request_steal(): number
  on_stolen_work(worker: number): void
  steal(): void
  raise_cutoff(cutoff: number): void
  next_assignment(worker: number): number
  on_worker_progress(worker: number): void
  snapshot(): void
  init(): void
  add_work(): void
  step_slice(budget: number): number
  flush(): void
}

export function instantiate(module: WebAssembly.Module) {
  const wasm = new WebAssembly.Instance(module).exports as Exports
  if (
    !(wasm.memory instanceof WebAssembly.Memory) ||
    !wasm.prepare ||
    !wasm.step_slice ||
    !wasm.flush ||
    !wasm.request_steal ||
    !wasm.stop
  )
    throw new Error('Incompatible Search WASM module')
  return {
    wasm,
    write(bytes: Uint8Array) {
      // reserve may grow linear memory and invalidate earlier views.
      const pointer = wasm.reserve(bytes.byteLength)
      new Uint8Array(wasm.memory.buffer, pointer, bytes.byteLength).set(bytes)
    },
    read() {
      const start = wasm.pointer()
      return new Uint8Array(
        wasm.memory.buffer.slice(start, start + wasm.length())
      )
    },
  }
}

export type Command = { run: number } & (
  | {
      ty: 'work'
      work: Uint8Array<ArrayBuffer>
      start?: { module: WebAssembly.Module; init: Uint8Array<ArrayBuffer> }
    }
  | { ty: 'cutoff'; value: number }
  | { ty: 'steal' }
  | { ty: 'stop' }
)
export type Reply = { run: number } & (
  | { ty: 'progress'; update: Uint8Array<ArrayBuffer> }
  | { ty: 'stolen'; update: Uint8Array<ArrayBuffer> }
  | { ty: 'stopped' }
  | { ty: 'err'; msg: string; load?: true }
)
