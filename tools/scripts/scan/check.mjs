import assert from 'node:assert/strict'
import { card, full, invalid, runEditor } from './editor.mjs'

await runEditor(process.argv[2], async ({ page, open, input, button }) => {
  const requests = []
  page.on('request', (request) => {
    if (/tesseract-core|eng\.traineddata|worker\.min/.test(request.url()))
      requests.push(new URL(request.url()))
  })
  const warmup = page.waitForRequest('**/worker.min*.js', { timeout: 5000 })
  await open()
  await warmup
  await input.setInputFiles([card, full, invalid])
  await page.getByAltText('card-sc.png').waitFor()
  assert.match(
    await page
      .getByAltText('card-sc.png')
      .evaluate(async (img) => (await (await fetch(img.src)).blob()).type),
    /^image\/(webp|jpeg)$/
  )
  await button('Clear').click()
  await page.getByAltText('full-sc.png').waitFor()
  await button('Clear').click()
  await page.getByAltText('apple-touch-icon.png').waitFor()
  assert.equal(
    requests.filter(({ pathname }) => pathname.endsWith('eng.traineddata.gz'))
      .length,
    1,
    'Cold batch must hydrate the language cache once'
  )
  assert.ok(
    requests.some(({ pathname }) => pathname.includes('tesseract-core'))
  )
  assert.deepEqual(
    [...new Set(requests.map(({ origin }) => origin))],
    ['https://localhost']
  )
})

await runEditor(
  process.argv[2],
  async ({ page, open, close, input, button, capture }) => {
    const ocrWorkers = () =>
      page.workers().filter((worker) => worker.url().includes('/worker.min'))
    await page.evaluate(() => {
      window.sounds = []
      window.Audio = new Proxy(Audio, {
        construct(Audio, args) {
          window.sounds.push(args[0])
          return new Audio(...args)
        },
      })
    })
    await open()
    assert.deepEqual(
      await page.evaluate(() => window.sounds),
      [],
      'Eager scan audio'
    )
    await input.setInputFiles(card)
    await page.getByAltText('card-sc.png').waitFor()
    assert.equal(
      await button('DEBUG').count(),
      0,
      'Debug images should be opt-in'
    )
    if (process.argv.includes('--debug')) {
      await button('Clear').click()
      await page.getByRole('checkbox', { name: 'Capture debug images' }).check()
      await input.setInputFiles(card)
      await button('DEBUG').waitFor()
    }
    assert.equal(ocrWorkers().length, 1, 'Expected one warm OCR worker')
    const [warmWorker] = ocrWorkers()
    await close()
    await open()
    assert.equal(
      ocrWorkers().length,
      1,
      'Closing an idle editor discarded warm OCR'
    )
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
      [],
      'Upload read pixels on the main thread'
    )
    assert.ok(
      page
        .workers()
        .some((worker) => worker.url().includes('preprocess.worker'))
    )
    assert.equal(ocrWorkers()[0], warmWorker, 'Second upload restarted OCR')
    const original = await page.getByAltText('full-sc.png').getAttribute('src')
    // Hold the recognition response at the browser boundary so cancellation
    // exercises active OCR even on a fast machine.
    const startRecognition = async () => {
      await page.evaluate(() => {
        window.recognizing = false
        const post = Worker.prototype.postMessage
        Worker.prototype.postMessage = function (message, ...args) {
          if (message.action === 'recognize') {
            Worker.prototype.postMessage = post
            window.recognizing = true
            this.addEventListener(
              'message',
              (event) => {
                if (event.data.jobId === message.jobId)
                  event.stopImmediatePropagation()
              },
              true
            )
          }
          return post.call(this, message, ...args)
        }
      })
      await input.setInputFiles(full)
      await page.waitForFunction(() => window.recognizing)
    }
    await startRecognition()
    await Promise.all([
      warmWorker.waitForEvent('close', { timeout: 5000 }),
      button('Clear file-queue').click(),
    ])
    await page.getByAltText('full-sc.png').waitFor({ state: 'detached' })
    assert.equal(
      await page.evaluate(
        async (url) =>
          fetch(url).then(
            () => true,
            () => false
          ),
        original
      ),
      false
    )
    // Discard the draft so the first capture tick doesn't save it.
    await button('Clear').click()
    const warming = page.waitForRequest('**/worker.min*.js')
    await capture(card, false)
    await warming
    await page.evaluate(() => window.tick())
    await page.locator('img[alt^="screen-capture-"]').waitFor()
    await Promise.all([
      ocrWorkers()[0].waitForEvent('close', { timeout: 5000 }),
      button('Stop Capture').click(),
    ])
    await close()

    await open()
    // A worker startup failure must preserve every file in selection order.
    await page.route('**/preprocess.worker-*.js', (route) => route.abort())
    await page.evaluate(() => {
      window.readbacks = []
    })
    // Stopping a countdown must not discard a separate upload batch.
    await capture(card, false)
    await input.setInputFiles([card, invalid])
    await page.getByAltText('card-sc.png').waitFor()
    await button('Stop Capture').click()
    assert.equal(await button('Clear file-queue').count(), 1)
    await button('Clear').click()
    await page.getByAltText('apple-touch-icon.png').waitFor()
    assert.deepEqual(await page.evaluate(() => window.readbacks), [true, true])
    await page.unroute('**/preprocess.worker-*.js')
    await close()

    await open()
    // Hold the fallback's color preview. OCR must start before it resolves.
    await page.evaluate(() => {
      window.offscreen = window.OffscreenCanvas
      window.OffscreenCanvas = undefined
      const encode = HTMLCanvasElement.prototype.toBlob
      HTMLCanvasElement.prototype.toBlob = function (callback, ...args) {
        if (!/^image\/(webp|jpeg)$/.test(args[0]))
          return encode.call(this, callback, ...args)
        HTMLCanvasElement.prototype.toBlob = encode
        return encode.call(
          this,
          (blob) => {
            window.finishEncoding = () => callback(blob)
          },
          ...args
        )
      }
    })
    await startRecognition()
    await page.waitForFunction(() => window.finishEncoding)
    await button('Clear file-queue').click()
    await page.evaluate(() => {
      window.OffscreenCanvas = window.offscreen
      window.finishEncoding()
    })
    await close()

    const gate = Promise.withResolvers()
    const workerScript = '**/worker.min*.js'
    await page.route(workerScript, async (route) => {
      await gate.promise
      await route.fallback()
    })
    // A worker with its script request held open is not in page.workers()
    // yet. Observe the actual native handle before releasing the download.
    await page.evaluate(() => {
      const NativeWorker = window.Worker
      window.coldWorkers = new Set()
      window.Worker = class extends NativeWorker {
        constructor(url, options) {
          super(url, options)
          if (String(url).includes('/worker.min')) window.coldWorkers.add(this)
        }
        terminate() {
          window.coldWorkers.delete(this)
          super.terminate()
        }
      }
      window.restoreWorker = () => {
        window.Worker = NativeWorker
      }
    })
    for (const action of ['clear', 'close', 'pagehide']) {
      const loading = page.waitForRequest(workerScript)
      await open()
      await loading
      assert.equal(await page.evaluate(() => window.coldWorkers.size), 1)
      if (action === 'clear') {
        await input.setInputFiles(full)
        await button('Clear file-queue').click()
      } else if (action === 'close') await close()
      else
        await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
      assert.equal(
        await page.evaluate(() => window.coldWorkers.size),
        0,
        action
      )
      if (action !== 'close') await close()
    }
    await page.evaluate(() => window.restoreWorker())
    await page.unroute(workerScript)
    gate.resolve()
    await open()
    await input.setInputFiles(invalid)
    await page.getByAltText('apple-touch-icon.png').waitFor()
    const [active] = ocrWorkers()
    await startRecognition()
    await input.setInputFiles([full, card])
    await Promise.all([
      active.waitForEvent('close', { timeout: 5000 }),
      close(),
    ])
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
      const proto = HTMLMediaElement.prototype
      const descriptor = Object.getOwnPropertyDescriptor(proto, 'srcObject')
      window.readbacks = []
      window.captureVideos = new Set()
      window.restoreVideo = () => {
        Object.defineProperty(proto, 'srcObject', descriptor)
        window.captureVideos.clear()
      }
      Object.defineProperty(proto, 'srcObject', {
        ...descriptor,
        set(stream) {
          if (stream) window.captureVideos.add(this)
          descriptor.set.call(this, stream)
        },
      })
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
    assert.deepEqual(
      await page.evaluate(() => window.readbacks),
      [],
      'Capture read pixels on the main thread'
    )
    await close()
    assert.equal(await page.evaluate(() => window.track.readyState), 'ended')
    assert.equal(
      await page.evaluate(() => [...window.captureVideos][0].srcObject),
      null
    )
    await page.evaluate(() => {
      window.restoreRead()
      window.restoreVideo()
    })

    // Model a browser unable to PNG-encode a video frame. Only the smaller
    // cropped card needs an encoder for its preview and Tesseract input.
    await open()
    await page.evaluate(() => {
      window.OffscreenCanvas = undefined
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

    await page.evaluate(() => {
      window.OffscreenCanvas = window.offscreen
    })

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

    await page.clock.install()
    await open()
    await page.evaluate(() => {
      window.OffscreenCanvas = undefined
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
    assert.ok(ocrWorkers().length)
    await page.clock.fastForward(119_000)
    assert.ok(ocrWorkers().length, 'OCR expired before two minutes')
    await Promise.all([
      ...ocrWorkers().map((worker) =>
        worker.waitForEvent('close', { timeout: 5000 })
      ),
      page.clock.fastForward(181_000),
    ])
    assert.equal(await page.evaluate(() => window.sounds.length), 2)
    assert.equal(page.workers().length, 0)
    await open()
    await input.setInputFiles(full)
    await page.getByAltText('full-sc.png').waitFor()
    await Promise.all([
      ...page
        .workers()
        .map((worker) => worker.waitForEvent('close', { timeout: 5000 })),
      page.evaluate(() =>
        window.dispatchEvent(new PageTransitionEvent('pagehide'))
      ),
    ])
    console.log(
      'Disc Editor queue, confirmation, capture and discard checks passed'
    )
  }
)
