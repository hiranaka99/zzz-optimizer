import type { OcrTextLine } from '@genshin-optimizer/zzz/disc-scanner'
import type { Block, Line, Word } from 'tesseract.js'

function contentWordsForLine(line: Line) {
  return line.words?.filter((w) => w.text.trim()) ?? []
}

function wordToBox(word: Word) {
  return {
    text: word.text.trim(),
    x: word.bbox.x0,
    y: word.bbox.y0,
    width: word.bbox.x1 - word.bbox.x0,
    height: word.bbox.y1 - word.bbox.y0,
  }
}

function unionWordBox(words: Word[]) {
  const x0 = Math.min(...words.map((w) => w.bbox.x0))
  const y0 = Math.min(...words.map((w) => w.bbox.y0))
  const x1 = Math.max(...words.map((w) => w.bbox.x1))
  const y1 = Math.max(...words.map((w) => w.bbox.y1))
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
}

function tesseractLineBox(line: Line) {
  return {
    x: line.bbox.x0,
    y: line.bbox.y0,
    width: line.bbox.x1 - line.bbox.x0,
    height: line.bbox.y1 - line.bbox.y0,
  }
}

function unionBoxes(
  ...boxes: { x: number; y: number; width: number; height: number }[]
) {
  const x0 = Math.min(...boxes.map((b) => b.x))
  const y0 = Math.min(...boxes.map((b) => b.y))
  const x1 = Math.max(...boxes.map((b) => b.x + b.width))
  const y1 = Math.max(...boxes.map((b) => b.y + b.height))
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
}

/** Dashed line box: full Tesseract line extent, including words it missed (e.g. short labels). */
function lineBoxFromWords(line: Line) {
  const tessBox = tesseractLineBox(line)
  const words = contentWordsForLine(line)
  if (!words.length) return tessBox
  return unionBoxes(tessBox, unionWordBox(words))
}

/** Tesseract.js 6+ no longer returns a flat line list; collect it from the block tree. */
function pageLines(blocks: Block[] | null) {
  return (blocks ?? []).flatMap((block) =>
    block.paragraphs.flatMap((paragraph) => paragraph.lines)
  )
}

// Active queues must never cancel each other's jobs. Only a drained pool
// can be handed to the next queue, and only for a short idle period.
const idleMs = 3 * 60_000
type OcrModule = typeof import('./ocrWorker.js')
type OcrWorker = ReturnType<OcrModule['createOcrWorker']>
type Batch = ReturnType<typeof createBatch>
const batches = new WeakMap<AbortSignal, Batch>()
let idle:
  | { batch: Batch; timer: ReturnType<typeof setTimeout>; detach: () => void }
  | undefined

function createBatch({ createOcrWorker }: OcrModule) {
  const controller = new AbortController()
  const capacity = Math.max(1, (navigator.hardwareConcurrency || 2) - 1)
  const available: OcrWorker[] = []
  const waiting: {
    resolve: (worker: OcrWorker) => void
    reject: (error: unknown) => void
  }[] = []
  let workers = 0
  let loading = 0
  function release(worker: OcrWorker) {
    const next = waiting.shift()
    if (next) next.resolve(worker)
    else available.push(worker)
  }
  async function start() {
    workers++
    loading++
    try {
      const worker = createOcrWorker(controller.signal)
      await worker.ready
      release(worker)
      // Only the first worker hydrates the cold language cache. Start
      // peers for remaining requests after that first worker is ready.
      if (workers === 1) {
        const peers = Math.min(capacity - 1, waiting.length)
        for (let i = 0; i < peers; i++) void start()
      }
    } catch (error) {
      workers--
      if (!workers) for (const job of waiting.splice(0)) job.reject(error)
    } finally {
      loading--
    }
  }
  function takeAvailable() {
    while (available.length) {
      const worker = available.pop()!
      if (!worker.dead) return worker
      workers--
    }
    return undefined
  }
  void start()
  return {
    pending: 0,
    signal: controller.signal,
    get alive() {
      return workers > 0 && !controller.signal.aborted
    },
    get loading() {
      return loading
    },
    close() {
      controller.abort()
      for (const job of waiting.splice(0)) job.reject(controller.signal.reason)
    },
    async recognize(png: ArrayBuffer) {
      const worker =
        takeAvailable() ??
        (await new Promise<OcrWorker>((resolve, reject) => {
          waiting.push({ resolve, reject })
          if (!workers || (workers > loading && workers < capacity))
            void start()
        }))
      try {
        return await worker.recognize(png)
      } finally {
        if (worker.dead) {
          workers--
          if (!workers && waiting.length && !controller.signal.aborted)
            void start()
        } else {
          release(worker)
        }
      }
    },
  }
}

function takeIdle() {
  if (!idle) return
  const { batch, timer, detach } = idle
  clearTimeout(timer)
  detach()
  window.removeEventListener('pagehide', discardIdleOcr)
  idle = undefined
  return batch.alive ? batch : undefined
}

export function discardIdleOcr() {
  takeIdle()?.close()
}

function keepWarm(batch: Batch, signal: AbortSignal) {
  discardIdleOcr()
  // Closing an idle editor can retain initialized workers, never a download.
  const cancelWarmup = () => {
    if (batch.loading) discardIdleOcr()
  }
  signal.addEventListener('abort', cancelWarmup, { once: true })
  idle = {
    batch,
    timer: setTimeout(discardIdleOcr, idleMs),
    detach: () => signal.removeEventListener('abort', cancelWarmup),
  }
  window.addEventListener('pagehide', discardIdleOcr, { once: true })
}

export function prewarmOcr(signal: AbortSignal) {
  void import('./ocrWorker.js')
    .then((ocr) => {
      if (!signal.aborted && !batches.has(signal))
        keepWarm(takeIdle() ?? createBatch(ocr), signal)
    })
    .catch(() => {
      // An actual scan can retry loading this optional chunk.
    })
}

export async function linesFromImage(
  png: ArrayBuffer,
  signal: AbortSignal
): Promise<OcrTextLine[]> {
  const ocr = await import('./ocrWorker.js')
  signal.throwIfAborted()
  const batch = batches.get(signal) ?? takeIdle() ?? createBatch(ocr)
  if (!batch.pending) {
    signal.addEventListener('abort', batch.close, { once: true })
    batches.set(signal, batch)
  }
  batch.pending++
  try {
    const rec = await batch.recognize(png)
    return pageLines(rec.blocks)
      .map((line) => {
        const contentWords = contentWordsForLine(line)
        const { x, y, width, height } = lineBoxFromWords(line)
        return {
          text: line.text.trim(),
          x,
          y,
          width,
          height,
          words: contentWords.map(wordToBox).filter((w) => w.text.length > 0),
        }
      })
      .filter((line) => line.text.length > 0)
  } finally {
    if (--batch.pending === 0) {
      signal.removeEventListener('abort', batch.close)
      batches.delete(signal)
      if (batch.alive) keepWarm(batch, signal)
    }
  }
}
