import type { OcrTextLine } from '@genshin-optimizer/zzz/disc-scanner'
import type { Block, Line, Scheduler, Word } from 'tesseract.js'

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

// Active queues must never cancel each other's jobs. Only a drained scheduler
// can be handed to the next queue, and only for a short idle period.
const idleMs = 30_000
type Batch = {
  scheduler: Scheduler
  workers: Set<Promise<void>>
  pending: number
  closed: boolean
  close: () => void
}
const batches = new WeakMap<AbortSignal, Batch>()
let idle: { batch: Batch; timer: ReturnType<typeof setTimeout> } | undefined

export function discardIdleOcr() {
  if (!idle) return
  clearTimeout(idle.timer)
  idle.batch.close()
  idle = undefined
}

function startBatch(
  signal: AbortSignal,
  createScheduler: () => Scheduler
): Batch {
  const batch: Batch = idle?.batch ?? {
    scheduler: createScheduler(),
    workers: new Set(),
    pending: 0,
    closed: false,
    close() {
      batch.closed = true
      void batch.scheduler.terminate()
    },
  }
  clearTimeout(idle?.timer)
  idle = undefined
  signal.addEventListener('abort', batch.close, { once: true })
  batches.set(signal, batch)
  return batch
}

export async function linesFromImage(
  png: ArrayBuffer,
  signal: AbortSignal
): Promise<OcrTextLine[]> {
  const { createScheduler, createOcrWorker } = await import('./ocrWorker.js')
  signal.throwIfAborted()
  const batch = batches.get(signal) ?? startBatch(signal, createScheduler)
  batch.pending++
  try {
    if (batch.workers.size < Math.min(batch.pending, 2)) {
      const ready = createOcrWorker().then((worker) => {
        // Worker initialization itself cannot be cancelled.
        if (batch.closed) void worker.terminate()
        else batch.scheduler.addWorker(worker)
      })
      batch.workers.add(ready)
      // Allow the next scan to retry a failed worker download.
      void ready.catch(() => batch.workers.delete(ready))
    }
    await Promise.any(batch.workers)
    signal.throwIfAborted()
    const rec = await batch.scheduler.addJob(
      'recognize',
      // Tesseract accepts a byte array in the browser, typed as Node Buffer.
      new Uint8Array(png) as Buffer,
      {},
      { blocks: true }
    )
    return pageLines(rec.data.blocks)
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
      if (!batch.closed) {
        discardIdleOcr()
        idle = { batch, timer: setTimeout(discardIdleOcr, idleMs) }
      }
    }
  }
}
