/// <reference types="vite/client" />
import { ImageProcessor, type Prepared, type ScanSource } from './prepareImage'
import PreprocessWorker from './preprocess.worker?worker'

export class Preprocessor {
  private worker: Worker | undefined
  private fallback: ImageProcessor | undefined
  private nextId = 0
  private pending = new Map<
    number,
    {
      onInput: (png: ArrayBuffer) => void
      resolve: (result?: Prepared) => void
    }
  >()
  private timer: ReturnType<typeof setTimeout> | undefined

  private start() {
    const worker = new PreprocessWorker()
    worker.onmessage = ({
      data,
    }: MessageEvent<{
      id: number
      result?: Prepared
      ocr?: ArrayBuffer
    } | null>) => {
      if (worker !== this.worker) return
      if (!data) return this.release()
      const job = this.pending.get(data.id)
      if (data.ocr) return job?.onInput(data.ocr)
      job?.resolve(data.result)
      this.pending.delete(data.id)
    }
    worker.onerror = (event) => {
      event.preventDefault()
      if (worker === this.worker) this.release()
    }
    worker.onmessageerror = () => {
      if (worker === this.worker) this.release()
    }
    return worker
  }

  private dispatch(
    source: ScanSource,
    debug: boolean,
    onInput: (png: ArrayBuffer) => void
  ) {
    const worker = (this.worker ??= this.start())
    const id = this.nextId++
    // Cloning a VideoFrame shares its media resource and retains the original
    // for the fallback if the worker fails to load.
    worker.postMessage({ id, source, debug })
    return new Promise<Prepared | undefined>((resolve) =>
      this.pending.set(id, { onInput, resolve })
    )
  }

  async prepare(
    source: ScanSource,
    debug: boolean,
    signal: AbortSignal,
    onInput: (png: ArrayBuffer) => void
  ) {
    clearTimeout(this.timer)
    try {
      if (
        typeof Worker !== 'undefined' &&
        typeof OffscreenCanvas !== 'undefined'
      ) {
        try {
          const result = await this.dispatch(source, debug, onInput)
          if (result) return result
        } catch {
          // A browser policy may block worker creation or the message transfer.
        }
      }
      signal.throwIfAborted()
      this.fallback ??= new ImageProcessor()
      return await this.fallback.prepare(source, debug, onInput, signal)
    } finally {
      if ('close' in source) source.close()
      // Reuse scratch space between five-second capture ticks.
      if (!signal.aborted && !this.pending.size) {
        clearTimeout(this.timer)
        this.timer = setTimeout(() => this.release(), 10_000)
      }
    }
  }

  release() {
    clearTimeout(this.timer)
    this.worker?.terminate()
    this.worker = undefined
    for (const job of this.pending.values()) job.resolve()
    this.pending.clear()
    this.fallback?.release()
    this.fallback = undefined
  }
}
