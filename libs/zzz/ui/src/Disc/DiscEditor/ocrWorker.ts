/// <reference types="vite/client" />
import {
  WorkerLoadError,
  workerErrorReason,
} from '@genshin-optimizer/common/util'
import type { Block } from 'tesseract.js'
import workerPath from 'tesseract.js/dist/worker.min.js?url'

// Tesseract.js 7's createWorker resolves only after the model is loaded.
// Own the native worker from the first request so even a stalled download
// can be cancelled. Keep its serial job protocol isolated in this adapter.
export function createOcrWorker(signal: AbortSignal) {
  const worker = new Worker(workerPath)
  let jobId = 0
  let loaded = false
  let dead = false
  let rejectJob: ((reason: unknown) => void) | undefined
  function fail(reason: unknown) {
    if (dead) return
    dead = true
    signal.removeEventListener('abort', terminate)
    worker.onmessage = worker.onerror = worker.onmessageerror = null
    worker.terminate()
    const reject = rejectJob
    rejectJob = undefined
    reject?.(reason)
  }
  function terminate() {
    fail(signal.reason)
  }
  signal.addEventListener('abort', terminate, { once: true })
  worker.onerror = (event) => fail(workerErrorReason(event, loaded))
  worker.onmessageerror = () => fail(new Error('Could not decode OCR message'))
  function request<T>(action: string, payload: object) {
    return new Promise<T>((resolve, reject) => {
      if (signal.aborted) {
        reject(signal.reason)
        return
      }
      if (dead) {
        reject(new Error('OCR worker stopped'))
        return
      }
      rejectJob = reject
      worker.onmessage = ({ data }) => {
        loaded = true
        if (data.jobId !== jobId) return
        rejectJob = undefined
        if (data.status === 'resolve') resolve(data.data)
        if (data.status === 'reject') {
          const msg = String(data.data)
          reject(
            action === 'load' || action === 'loadLanguage'
              ? new WorkerLoadError(msg)
              : new Error(msg)
          )
        }
      }
      try {
        worker.postMessage({ jobId: ++jobId, action, payload })
      } catch (error) {
        fail(error)
      }
    })
  }
  async function initialize() {
    const corePath = new URL('./ocr', document.baseURI).href
    await request('load', { options: { lstmOnly: true, corePath } })
    await request('loadLanguage', {
      langs: 'eng',
      options: {
        lstmOnly: true,
        langPath: `${corePath}/4.0.0_fast`,
        cachePath: '4.0.0_fast',
      },
    })
    await request('initialize', {
      langs: 'eng',
      oem: 1, // LSTM_ONLY
      config: {
        load_system_dawg: '0',
        load_freq_dawg: '0',
        load_unambig_dawg: '0',
        load_punc_dawg: '0',
        load_number_dawg: '0',
        load_bigram_dawg: '0',
      },
    })
  }
  return {
    get dead() {
      return dead
    },
    ready: initialize().catch((error) => {
      fail(error)
      throw error
    }),
    recognize(png: ArrayBuffer) {
      return request<{ blocks: Block[] | null }>('recognize', {
        image: new Uint8Array(png),
        options: {},
        output: { text: false, blocks: true },
      })
    },
  }
}
