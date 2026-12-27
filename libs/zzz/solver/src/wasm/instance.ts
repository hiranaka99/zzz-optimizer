type Exports = {
  memory: WebAssembly.Memory
  reserve(size: number): number
  pointer(): number
  length(): number
  prepare(): number
  next_assignment(worker: number): number
  on_worker_progress(worker: number): void
  snapshot(): void
  init(): void
  add_work(): void
  step_slice(budget: number): number
}

export function instantiate(module: WebAssembly.Module) {
  const wasm = new WebAssembly.Instance(module).exports as Exports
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

export type Assignment =
  | { work: Uint8Array<ArrayBuffer> }
  | {
      module: WebAssembly.Module
      init: Uint8Array<ArrayBuffer>
      work: Uint8Array<ArrayBuffer>
    }
export type Reply =
  | { ty: 'progress'; update: Uint8Array<ArrayBuffer>; idle: boolean }
  | { ty: 'err'; msg: string; load?: true }
