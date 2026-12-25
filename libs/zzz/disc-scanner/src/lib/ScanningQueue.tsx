import { isLoadError } from '@genshin-optimizer/common/util'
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

type ScanJob = { upload: boolean; result?: Processed }

export class ScanningQueue {
  private processor = new Preprocessor()
  debug = false
  private linesFromImage: Recognize
  private batch = new AbortController()
  get signal() {
    return this.batch.signal
  }
  constructor(linesFromImage: Recognize) {
    this.linesFromImage = linesFromImage
  }
  private processed = [] as Processed[]
  private outstanding = [] as Outstanding[]
  private scanning: ScanJob[] = []
  callback = (() => {}) as (data: ScanningData) => void
  onError = (() => {}) as (error: unknown) => void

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
      const job = { upload: 'f' in entry }
      this.scanning.push(job)
      void this.scan(entry, job)
    }
    this.callCB()
  }
  private async scan(entry: Outstanding, job: ScanJob) {
    let ocrError: unknown
    let ocrFailed = false
    const recognize: Recognize = async (png, signal) => {
      try {
        return await this.linesFromImage(png, signal)
      } catch (error) {
        if (!signal.aborted) {
          ocrFailed = true
          ocrError = error
        }
        throw error
      }
    }
    const result = await processEntry(
      entry,
      recognize,
      this.batch.signal,
      this.processor,
      this.debug
    ).catch(() => undefined)
    const index = this.scanning.indexOf(job)
    if (index === -1) return // cleared while processing
    if (result) {
      job.result = result
    } else if (ocrFailed) {
      if (isLoadError(ocrError)) {
        this.clearQueue()
        this.onError(ocrError)
        return
      }
      this.scanning.splice(index, 1)
      this.onError(ocrError)
    } else {
      this.scanning.splice(index, 1)
    }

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
  // Capture enqueues one frame only when the queue is empty. A backlog
  // therefore belongs to a file upload and must survive Stop Capture.
  get hasUploads() {
    return (
      this.outstanding.length > 0 ||
      this.processed.length > 0 ||
      this.scanning.some((job) => job.upload)
    )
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
