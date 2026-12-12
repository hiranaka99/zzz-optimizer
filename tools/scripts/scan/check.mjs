import assert from 'node:assert/strict'
import { card, full, invalid, runEditor } from './editor.mjs'

await runEditor(
  process.argv[2],
  async ({ page, open, close, input, button, capture }) => {
    const workerURLs = new Set()
    page.on('worker', (worker) => {
      if (worker.url().startsWith('blob:')) workerURLs.add(worker.url())
    })
    const ocrWorkers = () =>
      page.workers().filter((worker) => worker.url().includes('/worker.min'))
    await open()
    await input.setInputFiles(card)
    await page.getByAltText('card-sc.png').waitFor()
    assert.equal(ocrWorkers().length, 1, 'Expected one warm OCR worker')
    const [warmWorker] = ocrWorkers()
    await button('Clear').click()
    await page.evaluate(() => {
      const read = CanvasRenderingContext2D.prototype.getImageData
      window.readbacks = []
      window.restoreRead = () => {
        CanvasRenderingContext2D.prototype.getImageData = read
      }
      CanvasRenderingContext2D.prototype.getImageData = function (...args) {
        window.readbacks.push(this.getContextAttributes().willReadFrequently)
        return read.apply(this, args)
      }
    })
    await input.setInputFiles(full)
    await page.getByAltText('full-sc.png').waitFor()
    assert.deepEqual(
      await page.evaluate(() => window.readbacks),
      [true],
      'Only the initial panel should need a canvas readback'
    )
    assert.equal(ocrWorkers()[0], warmWorker, 'Second upload restarted OCR')
    await input.setInputFiles(invalid)
    await Promise.all([
      warmWorker.waitForEvent('close'),
      button('Clear file-queue').click(),
    ])
    await close()

    await open()
    // Cancel while the OCR copy is being encoded, before it can be posted.
    await page.evaluate(() => {
      const encode = HTMLCanvasElement.prototype.toBlob
      let calls = 0
      HTMLCanvasElement.prototype.toBlob = function (callback, ...args) {
        if (++calls !== 2) return encode.call(this, callback, ...args)
        HTMLCanvasElement.prototype.toBlob = encode
        window.finishEncoding = () => encode.call(this, callback, ...args)
      }
    })
    await input.setInputFiles(card)
    await page.waitForFunction(() => window.finishEncoding)
    await button('Clear file-queue').click()
    await page.evaluate(() => window.finishEncoding())
    await close()
    await open()

    const gate = Promise.withResolvers()
    const workerScript = '**/worker.min*.js'
    await page.route(workerScript, async (route) => {
      await gate.promise
      await route.fallback()
    })
    const loading = page.waitForRequest(workerScript)
    await input.setInputFiles(full)
    await loading
    await button('Clear file-queue').click()
    await page.unroute(workerScript)
    await input.setInputFiles(invalid)
    await page.getByAltText('apple-touch-icon.png').waitFor()
    gate.resolve()
    await input.setInputFiles([full, card])
    await close()
    await open()
    assert.equal(await page.getByText('Clear file-queue').count(), 0)
    await input.setInputFiles(card)
    await page.getByAltText('card-sc.png').waitFor()
    assert.equal(await page.getByText('Clear file-queue').count(), 0)
    const discarded = await page.getByAltText('card-sc.png').getAttribute('src')
    assert.ok(
      await page.evaluate(async (url) => (await fetch(url)).ok, discarded)
    )
    await close()
    assert.equal(
      await page.evaluate(async (url) => {
        try {
          return (await fetch(url)).ok
        } catch {
          return false
        }
      }, discarded),
      false,
      'closed preview is still readable'
    )

    await open()
    await input.setInputFiles([full, invalid, card])
    const preview = page.locator('.MuiModal-root img[alt$=".png"]')
    await preview.waitFor()
    assert.equal(await preview.getAttribute('alt'), 'full-sc.png')
    await button('Add Disc').click()
    await page.getByText('Disc added', { exact: true }).waitFor()
    await page.getByAltText('apple-touch-icon.png').waitFor()
    await page
      .getByText('Could not detect main stat, substats or set effect.')
      .waitFor()
    await button('Clear').click()
    await page.getByAltText('card-sc.png').waitFor()
    await close()

    await open()
    await page.evaluate(() => {
      const draw = CanvasRenderingContext2D.prototype.drawImage
      window.readbacks = []
      window.captureVideos = new Set()
      window.restoreDraw = () => {
        CanvasRenderingContext2D.prototype.drawImage = draw
        window.captureVideos.clear()
      }
      CanvasRenderingContext2D.prototype.drawImage = function (
        source,
        ...args
      ) {
        if (source instanceof HTMLVideoElement) window.captureVideos.add(source)
        return draw.call(this, source, ...args)
      }
    })
    await capture(invalid)
    await page
      .getByText('Could not detect main stat, substats or set effect.')
      .waitFor()
    const [captureWorker] = ocrWorkers()
    assert.ok(captureWorker)
    await page.evaluate(() => window.tick())
    await page
      .getByText('Resolve scan errors or clear to continue capture')
      .waitFor()
    await button('Clear').click()
    await page.getByText(/Next capture in/).waitFor()
    await page.evaluate(() => window.tick())
    await page
      .getByText('Could not detect main stat, substats or set effect.')
      .waitFor()
    assert.equal(ocrWorkers()[0], captureWorker)
    assert.equal(await page.evaluate(() => window.captureVideos.size), 1)
    assert.deepEqual(await page.evaluate(() => window.readbacks), [true, true])
    await Promise.all([captureWorker.waitForEvent('close'), close()])
    assert.equal(await page.evaluate(() => window.track.readyState), 'ended')
    assert.equal(
      await page.evaluate(() => [...window.captureVideos][0].srcObject),
      null
    )
    await page.evaluate(() => {
      window.restoreRead()
      window.restoreDraw()
    })

    // Model a browser unable to PNG-encode a video frame. Only the smaller
    // cropped card needs an encoder for its preview and Tesseract input.
    await open()
    await page.evaluate(() => {
      const encode = HTMLCanvasElement.prototype.toBlob
      HTMLCanvasElement.prototype.toBlob = function (callback, ...args) {
        if (this.height > 1000) return callback(null)
        return encode.call(this, callback, ...args)
      }
    })
    await capture(full)
    await page.locator('img[alt^="screen-capture-"]').waitFor()
    await page.evaluate(() => window.tick())
    await page
      .locator('.MuiSnackbar-root')
      .getByText('Duplicate disc detected')
      .waitFor()
    await button('Stop Capture').click()
    assert.equal(await page.evaluate(() => window.track.readyState), 'ended')
    await close()

    // An old permission prompt can resolve after a new capture has started.
    await open()
    await page.evaluate(() => {
      const share = navigator.mediaDevices.getDisplayMedia
      window.permission = Promise.withResolvers()
      navigator.mediaDevices.getDisplayMedia = async () => {
        navigator.mediaDevices.getDisplayMedia = share
        const stream = await share()
        window.previous = stream.getVideoTracks()[0]
        await window.permission.promise
        return stream
      }
    })
    await button('Capture Screen').click()
    await page.waitForFunction(() => window.previous)
    await close()
    await open()
    await capture(card)
    await page.evaluate(() => window.permission.resolve())
    await page.locator('img[alt^="screen-capture-"]').waitFor()
    assert.equal(await page.evaluate(() => window.previous.readyState), 'ended')
    await input.setInputFiles(invalid)
    await button('Clear file-queue').click()
    assert.equal(await page.evaluate(() => window.track.readyState), 'ended')
    await close()

    await open()
    await page.evaluate(() => {
      window.createImageBitmap = undefined
    })
    await input.setInputFiles({
      name: 'broken.png',
      mimeType: 'image/png',
      buffer: Buffer.from('not a PNG'),
    })
    await input.setInputFiles(full)
    await page.getByAltText('full-sc.png').waitFor()
    assert.equal(await page.getByText('Clear file-queue').count(), 0)
    await close()
    await Promise.all(
      page.workers().map((worker) => worker.waitForEvent('close'))
    )
    const retained = await page.evaluate(
      async (urls) => {
        const results = await Promise.allSettled(urls.map((url) => fetch(url)))
        return results.filter((r) => r.status === 'fulfilled' && r.value.ok)
          .length
      },
      [...workerURLs]
    )
    assert.equal(retained, 0, 'Discarded OCR worker scripts are still readable')
    console.log(
      'Disc Editor queue, confirmation, capture and discard checks passed'
    )
  }
)
