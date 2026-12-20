/// <reference types="vite/client" />
import type { Block } from 'tesseract.js'
import workerPath from 'tesseract.js/dist/worker.min.js?url'

// Tesseract.js 7's createWorker resolves only after the model is loaded.
// Own the native worker from the first request so even a stalled download
// can be cancelled. Keep its serial job protocol isolated in this adapter.
export function createOcrWorker(signal: AbortSignal) {
  const worker = new Worker(workerPath)
  let jobId = 0
  let rejectJob: (reason: unknown) => void
  function terminate() {
    worker.terminate()
    rejectJob(signal.reason)
  }
  signal.addEventListener('abort', terminate, { once: true })
  function request<T>(action: string, payload: object) {
    return new Promise<T>((resolve, reject) => {
      signal.throwIfAborted()
      rejectJob = reject
      worker.onerror = (event) => reject(Error(event.message))
      worker.onmessage = ({ data }) => {
        if (data.jobId !== jobId) return
        if (data.status === 'resolve') resolve(data.data)
        if (data.status === 'reject') reject(Error(data.data))
      }
      worker.postMessage({ jobId: ++jobId, action, payload })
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
    ready: initialize().catch((error) => {
      signal.removeEventListener('abort', terminate)
      worker.terminate()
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
