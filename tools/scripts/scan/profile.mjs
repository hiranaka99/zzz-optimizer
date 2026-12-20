import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { card, full, invalid, runEditor } from './editor.mjs'

// The help screenshot includes a few pixels of window chrome. Also cover an
// exact 16:9 frame by trimming them without rescaling the card or its text.
async function exactFrame(page) {
  await page.route('**/source.png', (route) => route.fulfill({ path: full }))
  const png = await page.evaluate(async () => {
    const image = new Image()
    image.src = '/source.png'
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 1920
    canvas.height = 1080
    canvas.getContext('2d').drawImage(image, 0, 0)
    return canvas.toDataURL().split(',')[1]
  })
  const path = 'dist/scanner-tools/16x9.png'
  writeFileSync(path, Buffer.from(png, 'base64'))
  return path
}

// Instrument the browser boundaries only. In particular do not replace OCR,
// the video element, the image decoders, or the actual canvas operations.
function measure() {
  // Keep the decoder available to the verifier during the <img> fallback run.
  window.decodeOCR = window.createImageBitmap.bind(window)
  const tasks = []
  new PerformanceObserver((list) => tasks.push(...list.getEntries())).observe({
    type: 'longtask',
  })
  const begin = () => {
    window.sample = { start: performance.now(), encodes: [] }
  }
  document.addEventListener(
    'change',
    (event) => {
      if (event.target.type === 'file') begin()
    },
    true
  )
  const tick = window.tick
  window.tick = () => {
    begin()
    tick()
  }
  const toBlob = HTMLCanvasElement.prototype.toBlob
  HTMLCanvasElement.prototype.toBlob = function (...args) {
    window.sample?.encodes.push([this.width, this.height])
    return toBlob.apply(this, args)
  }
  const post = Worker.prototype.postMessage
  Worker.prototype.postMessage = function (message, ...args) {
    if (message.action === 'recognize') {
      window.ocrInput = message.payload.image
      const start = performance.now()
      window.sample.beforeOCR = start - window.sample.start
      const done = ({ data }) => {
        if (data.jobId !== message.jobId || data.status !== 'resolve') return
        window.sample.ocr = performance.now() - start
        this.removeEventListener('message', done)
      }
      this.addEventListener('message', done)
    }
    return post.call(this, message, ...args)
  }
  document.addEventListener(
    'load',
    ({ target }) => {
      if (!target.matches?.('img[alt$=".png"]')) return
      const sample = window.sample
      sample.preview = performance.now() - sample.start
      sample.blocking = tasks
        .filter((task) => task.startTime >= sample.start)
        .reduce((sum, task) => sum + task.duration - 50, 0)
    },
    true
  )
}

async function result(image) {
  await image.decode()
  const { naturalWidth: width, naturalHeight: height } = image
  const svg = image.nextElementSibling
  const bounds = (el) => {
    const { x, y, width, height } = el.getBoundingClientRect()
    return [x, y, width, height]
  }
  if (
    svg &&
    (svg.getAttribute('viewBox') !== `0 0 ${width} ${height}` ||
      String(bounds(svg)) !== String(bounds(image)))
  )
    throw Error('Misaligned OCR overlay')
  const modal = image.closest('.MuiModal-root')
  // biome-ignore lint/performance/useDomNodeTextContent: compare visible lines of the editor
  const text = modal.innerText.split('\n').map((line) => line.trim())
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const hash = async (source) => {
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(source, 0, 0)
    const digest = await crypto.subtle.digest(
      'SHA-256',
      ctx.getImageData(0, 0, width, height).data
    )
    return new Uint8Array(digest).toHex()
  }
  const ocr = await window.decodeOCR(new Blob([window.ocrInput]))
  window.ocrInput = undefined
  const ocrPixels = await hash(ocr)
  ocr.close()
  return {
    crop: [width, height],
    pixels: await hash(image),
    ocrPixels,
    lines: image.parentElement.nextElementSibling?.textContent,
    boxes: Array.from(svg?.querySelectorAll('rect') ?? [], (rect) =>
      ['x', 'y', 'width', 'height'].map((key) => rect.getAttribute(key))
    ),
    inputs: Array.from(
      modal.querySelectorAll('input:not([type=file])'),
      (el) => el.value
    ),
    fields: text.slice(
      text.findIndex((line) => line.startsWith('Slot ')),
      text.findIndex((line) => line.startsWith('Upload Screenshot'))
    ),
    selected: Array.from(
      modal.querySelectorAll('button.MuiButton-colorSuccess'),
      (el) => el.textContent.trim()
    ),
    warnings: text.filter((line) => line.startsWith('Could not')),
  }
}

async function profile(build) {
  const outputs = {}
  const samples = []
  await runEditor(
    build,
    async ({ page, open, close, input, capture, browser, button }) => {
      console.log(build, browser.version(), process.version)
      const cdp = await page.context().newCDPSession(page)
      const heap = async () => {
        const { usedSize, backingStorageSize } = await cdp.send(
          'Runtime.getHeapUsage'
        )
        return (usedSize + backingStorageSize) / 1048576
      }
      await page.evaluate(measure)
      const scan = async (path, method) => {
        await open()
        let peak = await heap()
        const timer = setInterval(async () => {
          const current = await heap()
          peak = Math.max(peak, current)
        }, 20)
        try {
          if (method === 'capture') await capture(path)
          else await input.setInputFiles(path)
          await page.waitForFunction(() => window.sample?.preview)
        } finally {
          clearInterval(timer)
        }
        const reading = await page.evaluate(() => window.sample)
        assert.ok(reading.ocr > 0 && reading.preview > reading.ocr)
        if (
          page
            .workers()
            .some((worker) => worker.url().includes('preprocess.worker'))
        )
          assert.deepEqual(
            reading.encodes,
            [],
            'Unexpected main-thread PNG encode'
          )
        const preview = page.locator('.MuiModal-root img[alt$=".png"]')
        const observed = await preview.evaluate(result)
        const name = basename(path)
        if (outputs[name])
          assert.deepEqual(observed, outputs[name], `${method} ${name}`)
        else {
          const { crop, boxes, selected, inputs, warnings, fields } = observed
          if (path === invalid) {
            assert.deepEqual(warnings, [
              'Could not detect main stat, substats or set effect.',
            ])
          } else {
            assert.deepEqual(crop, path === card ? [475, 863] : [445, 825])
            assert.deepEqual(inputs, [
              'Branch & Blade Song',
              '15',
              'Inventory',
              '3',
              '2',
              '1',
              '3',
            ])
            assert.deepEqual(selected, [
              '1',
              'S',
              '15',
              'ATK%',
              'ATK',
              'PEN',
              'CRIT Rate%',
            ])
            assert.ok(
              fields.includes('HP') && fields.includes('2200') && boxes.length
            )
            assert.deepEqual(warnings, [])
          }
          console.log(name, crop, boxes.length, 'OCR boxes', observed.pixels)
          outputs[name] = observed
        }
        if (path === full && method !== 'fallback') {
          await button('Clear').click()
          await preview.waitFor({ state: 'detached' })
          if (method === 'capture') await page.evaluate(() => window.tick())
          else await input.setInputFiles(path)
          await page.waitForFunction(() => window.sample?.preview)
          const second = await page.evaluate(() => window.sample)
          reading.secondBeforeOCR = second.beforeOCR
          reading.secondPreview = second.preview
          assert.deepEqual(await preview.evaluate(result), observed)
        }
        await close()
        if (method === 'capture')
          assert.equal(
            await page.evaluate(() => window.track.readyState),
            'ended'
          )
        await cdp.send('HeapProfiler.collectGarbage')
        return { method, ...reading, peak, retained: await heap() }
      }
      for (const path of [card, invalid, await exactFrame(page)]) {
        await scan(path, 'upload')
        await scan(path, 'capture')
      }
      for (let i = 0; i < 9; i++) {
        for (const method of ['upload', 'capture']) {
          const sample = await scan(full, method)
          if (i >= 2) samples.push(sample)
        }
      }
      await page.evaluate(() => {
        window.VideoFrame = undefined
        window.OffscreenCanvas = undefined
        window.createImageBitmap = undefined
      })
      for (const path of [full, invalid]) {
        await scan(path, 'fallback')
        await scan(path, 'capture')
      }
    }
  )
  for (const method of ['upload', 'capture']) {
    const runs = samples.filter((r) => r.method === method)
    const summary = {}
    for (const key of [
      'beforeOCR',
      'ocr',
      'preview',
      'secondBeforeOCR',
      'secondPreview',
      'blocking',
      'peak',
      'retained',
    ]) {
      const values = runs.map((run) => run[key]).sort((a, b) => a - b)
      summary[key] = Number(values[3].toFixed(2))
    }
    console.log(
      method,
      summary,
      'maximum MiB',
      Math.max(...runs.map((run) => run.peak)).toFixed(2),
      'main-thread encodes',
      runs[0].encodes
    )
  }
  return outputs
}

const baseline = await profile(process.argv[2])
if (process.argv[3]) assert.deepEqual(await profile(process.argv[3]), baseline)
