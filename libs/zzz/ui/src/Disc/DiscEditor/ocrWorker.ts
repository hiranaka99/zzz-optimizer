/// <reference types="vite/client" />
import { createWorker } from 'tesseract.js'
import workerPath from 'tesseract.js/dist/worker.min.js?url'

export { createScheduler } from 'tesseract.js'

export function createOcrWorker() {
  // The default CDN loader leaves a script blob URL behind for each
  // terminated worker. Load the packaged worker directly from this site.
  return createWorker(
    'eng',
    undefined,
    {
      workerPath,
      workerBlobURL: false,
      corePath: './ocr',
      langPath: './ocr/4.0.0_fast',
      // Keep previously cached best_int data out of the fast model's namespace.
      cachePath: '4.0.0_fast',
    },
    {
      load_system_dawg: '0',
      load_freq_dawg: '0',
      load_unambig_dawg: '0',
      load_punc_dawg: '0',
      load_number_dawg: '0',
      load_bigram_dawg: '0',
    }
  )
}
