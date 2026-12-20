import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, join, resolve } from 'node:path'

const tools = createRequire(resolve('dist/scanner-tools/package.json'))
const { chromium } = tools('playwright-core')
const examples = 'libs/zzz/ui/src/Disc/DiscEditor'
export const full = join(examples, 'full-sc.png')
export const card = join(examples, 'card-sc.png')
export const invalid = 'apps/zzz-frontend/public/apple-touch-icon.png'

// Only the checked-in fixture is ever shared. Step the five-second countdown
// explicitly so OCR and editor work run at real speed, even on a busy machine.
function installCapture() {
  const setTimer = window.setTimeout
  const clearTimer = window.clearTimeout
  const cycles = new Map()
  window.setTimeout = (callback, delay, ...args) => {
    if (delay !== 5000 || !window.track)
      return setTimer(callback, delay, ...args)
    const id = setTimer(callback, 60000, ...args)
    cycles.set(id, callback)
    return id
  }
  window.clearTimeout = (id) => {
    cycles.delete(id)
    clearTimer(id)
  }
  window.tick = () => {
    const [id, callback] = cycles.entries().next().value
    clearTimeout(id)
    callback()
  }
  navigator.mediaDevices.getDisplayMedia = async () => {
    const image = new Image()
    image.src = window.fixture
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    const stream = canvas.captureStream(30)
    window.track = stream.getVideoTracks()[0]
    const draw = () => {
      if (!stream.active) return
      context.drawImage(image, 0, 0)
      requestAnimationFrame(draw)
    }
    draw()
    return stream
  }
}

// Only an explicitly paired older build can use the offline CDN fixtures.
export async function runEditor(build, run, legacy = false) {
  assert(
    build && existsSync(join(build, 'index.html')),
    'Pass a production build directory'
  )
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US' })
    page.setDefaultTimeout(20000)
    const blobWorkers = []
    page.on('worker', (worker) => {
      if (worker.url().startsWith('blob:')) blobWorkers.push(worker.url())
    })
    page.on('pageerror', (error) => {
      console.error(error)
      process.exitCode = 1
    })
    page.on('dialog', (dialog) => dialog.accept())
    await page.route('**/*', (route) => {
      const { hostname, pathname } = new URL(route.request().url())
      if (hostname === 'localhost') {
        const path = join(build, pathname === '/' ? 'index.html' : pathname)
        return route.fulfill(existsSync(path) ? { path } : { status: 404 })
      }
      if (!legacy || hostname !== 'cdn.jsdelivr.net') return route.abort()
      const name = basename(pathname)
      const path =
        name === 'worker.min.js'
          ? 'node_modules/tesseract.js/dist/worker.min.js'
          : name === 'eng.traineddata.gz'
            ? tools.resolve(
                '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'
              )
            : join('node_modules/tesseract.js-core', name)
      return route.fulfill({
        path,
        headers: { 'Access-Control-Allow-Origin': '*' },
      })
    })
    await page.addInitScript(installCapture)
    await page.goto('https://localhost/#/discs')
    assert.ok(await page.evaluate(() => typeof window.tick === 'function'))
    const button = (name) => page.getByRole('button', { name, exact: true })
    const input = page.locator('#disc-scan-file-input')
    const open = async () => {
      await button('Add disc').click()
      await input.waitFor({ state: 'attached' })
    }
    const close = async () => {
      await button('Close disc editor').click()
      await input.waitFor({ state: 'detached' })
    }
    const capture = async (path, tick = true) => {
      const url = `https://localhost/capture/${basename(path)}`
      await page.route(url, (route) => route.fulfill({ path }), { times: 1 })
      await page.evaluate((url) => {
        window.fixture = url
      }, url)
      await button('Capture Screen').click()
      await page.getByText(/Next capture in/).waitFor()
      if (tick) await page.evaluate(() => window.tick())
    }
    await run({ page, button, input, open, close, capture, browser })
    assert.deepEqual(blobWorkers, [], 'Unexpected blob worker URLs')
  } finally {
    await browser.close()
  }
}
