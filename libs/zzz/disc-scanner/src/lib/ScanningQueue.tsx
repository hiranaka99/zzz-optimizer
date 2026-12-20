import { Preprocessor } from './preprocessor'
import type { Outstanding, Processed, Recognize } from './processImg'
import { processEntry } from './processImg'

export type { OcrBox, OcrTextLine, OcrWordBox, Processed } from './processImg'

export type ScanningData = {
  processedNum: number
  outstandingNum: number
  scanningNum: number
}
const maxProcessingCount = 3,
  maxProcessedCount = 16

export class ScanningQueue {
  private processor = new Preprocessor()
  debug = false
  private linesFromImage: Recognize
  private batch = new AbortController()
  constructor(linesFromImage: Recognize) {
    this.linesFromImage = linesFromImage
  }
  private processed = [] as Processed[]
  private outstanding = [] as Outstanding[]
  private scanning: { result?: Processed }[] = []
  callback = (() => {}) as (data: ScanningData) => void

  addFiles(files: Outstanding[]) {
    this.outstanding.push(...files)
    this.processQueue()
  }
  processQueue() {
    const numProcessing = Math.min(
      maxProcessedCount - this.processed.length - this.scanning.length,
      maxProcessingCount - this.scanning.filter((job) => !job.result).length,
      this.outstanding.length
    )
    for (const entry of this.outstanding.splice(0, numProcessing)) {
      const job = {}
      this.scanning.push(job)
      void this.scan(entry, job)
    }
    this.callCB()
  }
  private async scan(entry: Outstanding, job: { result?: Processed }) {
    const result = await processEntry(
      entry,
      this.linesFromImage,
      this.batch.signal,
      this.processor,
      this.debug
    ).catch(() => undefined)
    const index = this.scanning.indexOf(job)
    if (index === -1) return // cleared while processing
    if (result) job.result = result
    else this.scanning.splice(index, 1)

    // OCR may finish out of order. Only publish the ready prefix.
    while (this.scanning[0]?.result) {
      this.processed.push(this.scanning[0].result)
      this.scanning.shift()
    }
    this.processQueue()
  }
  private callCB() {
    this.callback({
      processedNum: this.processed.length,
      outstandingNum: this.outstanding.length,
      scanningNum: this.scanning.length,
    })
  }
  shiftProcessed(): Processed | undefined {
    const processed = this.processed.shift()
    if (processed) this.processQueue()
    return processed
  }
  get isScanning() {
    return this.scanning.length > 0
  }
  clearQueue() {
    this.batch.abort()
    this.processor.release()
    this.batch = new AbortController()
    this.processed = []
    for (const entry of this.outstanding) {
      if ('panel' in entry && 'close' in entry.panel) entry.panel.close()
    }
    this.outstanding = []
    this.scanning = []
    this.callCB()
  }
}
