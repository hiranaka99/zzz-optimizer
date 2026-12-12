/// <reference types="vite/client" />
import { createWorker } from 'tesseract.js'
import workerPath from 'tesseract.js/dist/worker.min.js?url'

export { createScheduler } from 'tesseract.js'

export function createOcrWorker() {
  // The default CDN loader leaves a script blob URL behind for each
  // terminated worker. Load the packaged worker directly from this site.
  return createWorker('eng', undefined, { workerPath, workerBlobURL: false })
}
