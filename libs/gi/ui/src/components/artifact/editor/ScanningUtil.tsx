import { imageDataToCanvas } from '@genshin-optimizer/common/img-util'
import { BorrowManager } from '@genshin-optimizer/common/util'
import type { Block, RecognizeResult, Scheduler } from 'tesseract.js'
import { createScheduler, createWorker } from 'tesseract.js'

/** Tesseract.js 6+ no longer returns a flat line list; collect it from the block tree. */
function pageLines(blocks: Block[] | null) {
  return (blocks ?? []).flatMap((block) =>
    block.paragraphs.flatMap((paragraph) => paragraph.lines)
  )
}

const workerCount = 2

const schedulers = new BorrowManager(
  async (language): Promise<Scheduler> => {
    const scheduler = createScheduler()
    const promises = Array(workerCount)
      .fill(0)
      .map(async (_) => {
        const worker = await createWorker(language, undefined, {
          errorHandler: console.error,
          langPath: './assets',
        })
        scheduler.addWorker(worker)
      })

    await Promise.any(promises)
    return scheduler
  },
  (_language, value) => {
    value.then((value) => value.terminate())
  }
)

export async function textsFromImage(
  imageData: ImageData,
  options: object | undefined = undefined
): Promise<string[]> {
  const canvas = imageDataToCanvas(imageData)
  const rec = await schedulers.borrow(
    'genshin_fast_09_04_21',
    async (scheduler) =>
      (await (
        await scheduler
      ).addJob('recognize', canvas, options, {
        blocks: true,
      })) as RecognizeResult
  )
  return pageLines(rec.data.blocks).map((line) => line.text)
}
