import {
  encodeDiscPng,
  type OcrTextLine,
} from '@genshin-optimizer/zzz/disc-scanner'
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

// Share workers only across concurrent jobs in the same live queue.
type Batch = {
  scheduler: Scheduler
  workers: Promise<void>[]
  pending: number
  close: () => void
}
const batches = new WeakMap<AbortSignal, Batch>()

function startBatch(signal: AbortSignal, scheduler: Scheduler): Batch {
  const close = () => {
    signal.removeEventListener('abort', close)
    batches.delete(signal)
    void scheduler.terminate()
  }
  signal.addEventListener('abort', close, { once: true })
  const batch = { scheduler, workers: [], pending: 0, close }
  batches.set(signal, batch)
  return batch
}

export async function linesFromImage(
  imageData: ImageData,
  signal: AbortSignal
): Promise<OcrTextLine[]> {
  const { createScheduler, createOcrWorker } = await import('./ocrWorker.js')
  signal.throwIfAborted()
  const batch = batches.get(signal) ?? startBatch(signal, createScheduler())
  batch.pending++
  try {
    if (batch.workers.length < Math.min(batch.pending, 2)) {
      batch.workers.push(
        createOcrWorker().then((worker) => {
          // Worker initialization itself cannot be cancelled.
          if (batches.get(signal) !== batch) void worker.terminate()
          else batch.scheduler.addWorker(worker)
        })
      )
    }
    // Tesseract reads a canvas asynchronously before posting its job. A
    // cancelled scan can terminate the worker during that read. Finish the
    // read here so cancellation can still prevent the dispatch.
    const [, png] = await Promise.all([
      Promise.any(batch.workers),
      encodeDiscPng(imageData).then((blob) => blob.arrayBuffer()),
    ])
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
    batch.pending--
    if (!batch.pending && !signal.aborted) batch.close()
  }
}
