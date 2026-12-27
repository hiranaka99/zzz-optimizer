// Bundle for Node with esbuild. See docs/zzz-performance.md for the commands.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { resolve, sep } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { gzipSync } from 'node:zlib'
import { SandboxStorage } from '@genshin-optimizer/common/database'
import { compressToB64Gzip } from '@genshin-optimizer/common/util'
import { allSpecialtyKeys } from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  maxedDevWengine,
  randomDevDisc,
} from '@genshin-optimizer/zzz/db/devData'
import { chromium } from 'playwright-core'
import { fiveHits } from '../../libs/zzz/solver/benchmarkSearches'

const [
  directory,
  mode = 'routes',
  size = '2000',
  runs = '9',
  workers,
  wasmDirectory,
] = process.argv.slice(2)
assert(directory, 'Pass a Vite production output directory')
let dir = resolve(directory)
assert(
  existsSync(resolve(dir, 'index.html')),
  'Pass a Vite production output directory'
)
const count = Number(size)
const repeats = Number(runs)
assert(
  Number.isInteger(count) &&
    count > 0 &&
    Number.isInteger(repeats) &&
    repeats > 0
)
const seed = fixture(count)

function fixture(count) {
  let state = 42
  const random = Math.random
  Math.random = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const raw = {}
  try {
    for (const index of [1, 2, 3, 4]) {
      const db = new ZzzDatabase(index, new SandboxStorage())
      for (let i = 0; i < count + (index === 1 ? 0 : index); i++) {
        const disc = randomDevDisc()
        // Make four, five and six copies possible even in a small search.
        if (mode === 'partitioned' && i % 3 === 0)
          disc.setKey = 'BranchBladeSong'
        db.discs.new(disc)
      }
      // Isolate inventory interactions from inactive database hydration.
      if (mode === 'scroll' || mode === 'filters') {
        db.saveStorage()
        return Object.fromEntries(db.storage.entries)
      }
      const key = mode === 'five-hits' ? 'Ellen' : 'Anby'
      db.chars.getOrCreate(key)
      db.wengines.new({
        ...maxedDevWengine(
          key === 'Ellen' ? 'DeepSeaVisitor' : 'HellfireGears'
        ),
        location: key,
      })
      db.teams.getOrCreate(key)
      if (key === 'Ellen') {
        db.chars.set(key, { promotion: 5 })
        assert(
          db.teams.setTargetHits(
            key,
            fiveHits.map((hit) => ({ ...hit, stunned: true }))
          )
        )
        db.teams.setTargetSettings(key, { critMode: 'avg' })
      } else {
        if (mode === 'partitioned') {
          db.wengines.new(maxedDevWengine('HellfireGears'))
          db.wengines.new(maxedDevWengine('DemaraBatteryMarkII'))
        }
        db.teams.setTargetHit('Anby', {
          sheet: 'Anby',
          name: 'BasicAttackTurboVolt_0',
          dim: 'standardDmg',
        })
        db.teams.setConditional(
          'Anby',
          'Anby',
          'core_after3rdBasic',
          'Anby',
          null,
          1
        )
      }
      db.teams.setTeammateOptConfigId(
        key,
        key,
        db.optConfigs.new({ maxBuildsToShow: 5 })
      )
      db.dbMeta.set({ name: `Seed ${index}`, optCharKey: key })
      db.saveStorage()
      const entries = Object.fromEntries(db.storage.entries)
      if (index === 1) {
        Object.assign(raw, entries)
      }
      raw[`zzz_extraDatabase_${index}`] = compressToB64Gzip(entries)
    }
  } finally {
    Math.random = random
  }
  return raw
}

let root = 'http://localhost/'
let wasmRequests = 0

// Chromium can fetch nested workers outside Playwright's context.route.
// Only serve generated worker scripts and the Search WASM here. Other requests use the fixtures.
function serveWorker(req, res) {
  const wasm = /^\/assets\/zzz_search-[\w-]+\.wasm$/.test(req.url)
  if (wasm) wasmRequests++
  else if (!/^\/assets\/(?:workerHandle|child)-[\w-]+\.js$/.test(req.url))
    return res.writeHead(404).end()
  readFile(resolve(dir, req.url.slice(1))).then(
    (js) =>
      res
        .writeHead(200, {
          'Content-Type': wasm ? 'application/wasm' : 'text/javascript',
        })
        .end(js),
    () => res.writeHead(404).end()
  )
}

async function createPage(browser, data) {
  const context = await browser.newContext({
    viewport: { width: 1500, height: 950 },
    locale: 'en-US',
    storageState: {
      cookies: [],
      origins: [
        {
          origin: new URL(root).origin,
          localStorage: Object.entries(data).map(([name, value]) => ({
            name,
            value,
          })),
        },
      ],
    },
  })
  await context.route('**/*', async (r) => {
    const u = new URL(r.request().url()),
      path = resolve(
        dir,
        decodeURIComponent(u.pathname.slice(1)) || 'index.html'
      )
    if (u.pathname.endsWith('.wasm')) wasmRequests++
    if (
      u.origin === new URL(root).origin &&
      path.startsWith(dir + sep) &&
      existsSync(path)
    )
      return r.fulfill({ path })
    if (u.pathname.startsWith('/release/'))
      return r.fulfill({ json: { body: 'Release fixture' } })
    return r.fulfill({ status: 404, body: '' })
  })
  const p = await context.newPage()
  p.setDefaultTimeout(20000)
  p.on('pageerror', (err) => {
    console.error(err)
    process.exitCode = 1
  })
  await p.addInitScript(() => {
    window.resetTimings = () => {
      window.timings = {
        long: [],
        workers: 0,
        requests: 0,
        created: 0,
        stopped: 0,
      }
    }
    window.resetTimings()
    new PerformanceObserver((l) =>
      timings.long.push(
        ...l
          .getEntries()
          .map((e) => [Math.round(e.startTime), Math.round(e.duration)])
      )
    ).observe({ type: 'longtask', buffered: true })
    const now = () => Math.round(performance.now())
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args)
        timings.created++

        this.addEventListener('message', ({ data: m }) => {
          if (m.ty === 'progress') {
            timings.ready ??= now()
            if (m.computed + m.skipped > 0) timings.progress ??= now()
          }
          if (m.ty === 'err') timings.error = m.msg
        })
      }
      postMessage(message, ...args) {
        // Compare both the coordinator protocol and earlier direct workers.
        if (message.ty === 'init') {
          timings.dispatched ??= now()
          timings.requests++
          timings.workers += message.numWorkers ?? 1
        }
        super.postMessage(message, ...args)
      }
      terminate() {
        timings.stopped++
        timings.terminated = now()
        super.terminate()
      }
    }
    const save = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (k.startsWith('zzz_generatedBuildList_')) {
        timings.saved = now()
        const list = JSON.parse(v)
        timings.result = list.builds
        timings.partial = list.partial
      }
      return save.call(this, k, v)
    }
    document.addEventListener(
      'click',
      (e) => {
        const label = e.target
          .closest('button')
          ?.textContent.trim()
          .toLowerCase()
        if (label === 'optimize') timings.start = now()
        if (label === 'cancel') timings.cancel = now()
      },
      true
    )
  })
  return p
}

async function open(browser, url = '', data = seed) {
  const page = await createPage(browser, data)
  await page.goto(root + url)
  return page
}

const destinations = [
  ['/characters', 'Add Character'],
  ['/wengines', 'Add W-Engine'],
  ['/discs', 'Add disc'],
  ['/settings', 'Current Database'],
  ['/optimize', 'Basic Attack: Turbo Volt'],
]

// Include dynamic imports that a static manifest walk can't see. Open each
// destination in a new context so earlier routes don't warm its dependencies.
async function measurePayload(browser) {
  const rows = {}
  for (const [hash, marker] of destinations) {
    const page = await createPage(browser, seed)
    const files = new Set()
    page.on('response', (response) => {
      const url = new URL(response.url())
      if (
        url.origin === new URL(root).origin &&
        url.pathname.endsWith('.js') &&
        response.ok()
      )
        files.add(url.pathname)
    })
    await page.addInitScript(() => {
      window.redundantWrites = 0
      const put = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith('zzz_disc_') && this.getItem(key) === value)
          window.redundantWrites++
        return put.call(this, key, value)
      }
    })
    async function bytes(paths) {
      let raw = 0
      let gzip = 0
      for (const path of paths) {
        const data = await readFile(resolve(dir, path.slice(1)))
        raw += data.length
        gzip += gzipSync(data, { level: 6 }).length
      }
      return { chunks: paths.size, raw, gzip }
    }
    try {
      await page.goto(root)
      await ready(page, 'Release fixture')
      assert.equal(wasmRequests, 0, 'WASM loaded on Home')
      const home = new Set(files)
      if (!rows.home) {
        rows.home = await bytes(home)
        console.log(
          'Redundant disc writes',
          await page.evaluate(() => window.redundantWrites)
        )
      }
      await page.evaluate((route) => {
        location.hash = route
      }, hash)
      await ready(page, marker)
      assert.equal(wasmRequests, 0, 'WASM loaded before Search')
      rows[hash] = await bytes(files.difference(home))
    } finally {
      await page.context().close()
    }
  }
  console.table(rows)
}

async function ready(page, text) {
  return page.evaluate(async (txt) => {
    const start = performance.now()
    while (!document.body.textContent.includes(txt)) {
      if (performance.now() - start > 12000)
        throw new Error(
          `Missing ${txt}: ${document.body.textContent.slice(0, 200)}`
        )
      await new Promise(requestAnimationFrame)
    }
    await new Promise(requestAnimationFrame)
    return Math.round(performance.now())
  }, text)
}

function clickAt(page, label) {
  return page
    .getByRole('button', { name: label, exact: true })
    .evaluate((b) => {
      const t = performance.now()
      b.click()
      return Math.round(t)
    })
}

async function closePanel(page) {
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
}

async function measureFilters(browser) {
  const page = await open(browser, '#/discs')
  try {
    const matches = Object.entries(seed).filter(
      ([key, value]) =>
        key.startsWith('zzz_disc_') && JSON.parse(value).slotKey === '1'
    ).length
    const filtered = page.getByRole('status').filter({
      hasText: new RegExp(`^${matches} of ${count} discs$`),
    })
    await page
      .getByRole('group', { name: 'Slot', exact: true })
      .getByRole('button', { name: 'Slot 1', exact: true })
      .click()
    await filtered.waitFor()

    const results = []
    for (let i = 0; i < repeats; i++) {
      const row = {}
      for (const [key, button, title] of [
        ['drawer', 'More filters', 'Disc Filter'],
        ['editor', 'Add disc', 'Upload Screenshot'],
      ]) {
        const start = await clickAt(page, button)
        const end = await ready(page, title)
        row[key] = end - start
        await closePanel(page)
        assert(await filtered.isVisible(), 'Slot 1 inventory count changed')
        row[`${key}Block`] = await page.evaluate(
          ([start, end]) =>
            timings.long.reduce((sum, [t, d]) => {
              const overlap = Math.min(end, t + d) - Math.max(start, t)
              return sum + Math.max(0, overlap - 50)
            }, 0),
          [start, end]
        )
      }
      results.push(row)
    }
    return results
  } finally {
    await page.context().close()
  }
}

async function measureRoute(browser, route) {
  const p = await open(browser, route === 'direct' ? '#/optimize' : '')
  try {
    const out = {}
    if (route !== 'direct') {
      out.home = await ready(p, 'Release fixture')
      const [text] = await p.locator('body').allInnerTexts()
      assert(
        text.includes(`Seed ${seed.zzz_dbIndex}`) &&
          text.includes(`Discs\n${count}\n`) &&
          text.includes('W-Engines\n1') &&
          text.includes('Quick Links'),
        text.slice(0, 150)
      )
      out.block = await p.evaluate(() =>
        timings.long.reduce((n, [, d]) => n + Math.max(0, d - 50), 0)
      )
    }
    const start = await p.evaluate((r) => {
      const t = performance.now()
      if (r !== 'direct') location.hash = `/${r}`
      return Math.round(t)
    }, route)
    if (route === 'optimize' || route === 'direct') {
      const t = await ready(p, 'Basic Attack: Turbo Volt')
      out[route] = route === 'direct' ? t : t - start
      assert.deepEqual(
        await p.evaluate(
          () => JSON.parse(localStorage.zzz_team_Anby).frames[0]
        ),
        JSON.parse(seed.zzz_team_Anby).frames[0]
      )
    } else if (route === 'settings') {
      out.settings = (await ready(p, 'Current Database')) - start
      assert.deepEqual(
        await p.locator('input').evaluateAll((a) =>
          a
            .map((e) => e.value)
            .filter((x) => x.startsWith('Seed'))
            .sort()
        ),
        ['Seed 1', 'Seed 2', 'Seed 3', 'Seed 4']
      )
    } else {
      out.discs = (await ready(p, 'Add disc')) - start
      let at = await clickAt(p, 'More filters')
      out.drawer = (await ready(p, 'Disc Filter')) - at
      await closePanel(p)
      at = await clickAt(p, 'Duplicates')
      out.duplicates = (await ready(p, 'Duplicate discs')) - at
      await closePanel(p)
      at = await clickAt(p, 'Add disc')
      out.editor = (await ready(p, 'Upload Screenshot')) - at
    }
    return out
  } finally {
    await p.context().close()
  }
}

async function measureSearch(browser, wasm = false) {
  wasmRequests = 0
  // page.workers() omits nested dedicated workers. Check their actual
  // browser target IDs too, including disposal on Cancel.
  const cdp = await browser.newBrowserCDPSession()
  async function liveWorkers() {
    const { targetInfos } = await cdp.send('Target.getTargets')
    return targetInfos
      .filter((t) => t.type === 'worker' && t.url.startsWith(root))
      .map((t) => t.targetId)
      .sort()
  }
  async function checkCancelled() {
    // Chrome removes dedicated worker targets asynchronously after terminate().
    for (let attempt = 0; attempt < 100; attempt++) {
      if (!(await liveWorkers()).length) return
      await delay(50)
    }
    assert.deepEqual(await liveWorkers(), [], 'Orphaned workers after Cancel')
  }
  const data = { ...seed }

  const cfg = JSON.parse(data.zzz_optConfig_0)
  if (mode === 'rainbow') cfg.allowRainbow = true
  if (mode === 'partitioned') {
    cfg.allowRainbow = true
    cfg.setFilter4 = ['BranchBladeSong']
    cfg.optWengine = true
    cfg.wEngineTypes = allSpecialtyKeys
  }
  data.zzz_optConfig_0 = JSON.stringify(cfg)
  const p = await open(browser, '#/optimize', data)
  try {
    const button = (name) => p.getByRole('button', { name })
    await p.getByRole('tab', { name: /Optimize & Builds/i }).click()
    await button(/^optimize$/i).waitFor()
    if (workers) {
      assert(Number.isInteger(Number(workers)) && Number(workers) > 0)
      await button('Advanced settings').click()
      await p.getByRole('combobox', { name: 'Workers' }).click()
      await p
        .getByRole('option', {
          name: new RegExp(`^${workers} Workers?$`, 'i'),
        })
        .click()
    }
    await button('Disc filters').click()
    const edit = await button(/Use equipped Discs/i).evaluate(async (btn) => {
      const frame = () => new Promise(requestAnimationFrame)
      await frame()
      const start = performance.now()
      for (let i = 0; i < 10; i++) {
        btn.click()
        await frame()
        await frame()
      }
      const end = performance.now()
      return {
        edit: Math.round(end - start),
        editBlock: timings.long
          .filter(([t]) => t >= start && t <= end)
          .reduce((s, [, d]) => s + d - 50, 0),
      }
    })
    await p.keyboard.press('Escape')
    assert.equal(wasmRequests, 0, 'WASM loaded before Optimize')
    const go = button(/^optimize$/i)
    if (mode === 'grouped') {
      // Cancel at the first opportunity, including the paint before dispatch.
      await go.evaluate((b) => b.click())
      await button(/^cancel$/i).evaluate((b) => b.click())
      await go.waitFor()
      const early = await p.evaluate(async () => {
        await new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done))
        )
        return timings
      })
      assert.equal(early.saved, undefined)
      assert.equal(early.created, early.stopped)
      edit.earlyCancel = early.cancel - early.start

      // Also cover termination once the worker has received the request.
      await p.evaluate(() => window.resetTimings())
      await go.click()
      await p.waitForFunction(() => timings.requests > 0)
      await button(/^cancel$/i).evaluate((b) => b.click())
      await p.waitForFunction(() => timings.stopped === timings.created)
      edit.cancel = await p.evaluate(() => timings.terminated - timings.cancel)
      assert.equal(await p.evaluate(() => timings.saved), undefined)
    }

    await checkCancelled()
    const previousRequests = wasmRequests
    const results = []
    let pool
    let warm = 0
    for (let i = 0; i < repeats; i++) {
      await p.evaluate(() => window.resetTimings())
      await go.click()
      await p.waitForFunction(() => timings.saved || timings.error, null, {
        timeout: 300000,
      })
      const t = await p.evaluate(() => timings)
      assert(!t.error, t.error)
      assert.equal(
        wasmRequests - previousRequests,
        Number(wasm),
        'Unexpected WASM requests'
      )
      const live = await liveWorkers()
      assert(live.length > 1, 'Expected a coordinator and children')
      if (pool) {
        // TypeScript discards children with a pending steal at completion.
        // Rust retains its entire pool and can add children on demand.
        const reused = pool.filter((id) => live.includes(id))
        assert(reused.length > 1, 'No child worker reused')
        if (wasm)
          assert.deepEqual(reused, pool, 'Rust discarded a pooled worker')
      }
      pool = live
      if (workers) assert.equal(t.workers, Number(workers))
      assert.equal(t.requests, warm + t.created, 'Idle workers were not reused')
      warm = t.requests - t.stopped
      assert(warm >= 0)
      assert.equal(t.result.length, 5)
      const scores = t.result.map((b) => b.value)
      assert.deepEqual(
        scores,
        [...scores].sort((a, b) => b - a)
      )
      const ids = t.result.map((build) =>
        cfg.optWengine ? [build.wengineId, build.discIds] : build.discIds
      )
      assert.equal(new Set(ids.map((id) => JSON.stringify(id))).size, 5)
      for (const build of t.result) {
        if (mode === 'five-hits') assert.equal(build.hitValues.length, 5)
        if (cfg.optWengine)
          assert(
            data[build.wengineId] && build.wengineId.startsWith('zzz_wengine_')
          )
        else assert.equal(build.wengineId, 'zzz_wengine_0')
        const sets = {}
        for (const [slot, id] of Object.entries(build.discIds)) {
          const disc = JSON.parse(data[id])
          assert.equal(disc.slotKey, slot)
          sets[disc.setKey] = (sets[disc.setKey] || 0) + 1
        }
        if (!cfg.allowRainbow)
          assert.deepEqual(Object.values(sets).sort(), [2, 4])
        if (mode === 'partitioned') assert(sets.BranchBladeSong >= 4)
      }
      if (results.length) {
        assert.deepEqual(results[0].builds, t.result)
      } else {
        console.log(
          cfg.optWengine ? 'Ranked equipment IDs' : 'Ranked disc IDs',
          JSON.stringify(ids)
        )
      }
      const out = {
        builds: t.result,
        workers: t.workers,
        liveWorkers: live.length,
        wasmRequests: wasmRequests - previousRequests,
        created: t.created,
        dispatch: t.dispatched - t.start,
        ready: t.ready - t.start,
        progress: t.progress - t.start,
        saved: t.saved - t.start,
        scores,
      }
      console.log('Search ms', { ready: out.ready, saved: out.saved })
      results.push(out)
    }
    if (mode === 'five-hits' && count >= 2000) {
      // Only a long Search leaves the user enough time to keep partial results.
      await p.evaluate(() => window.resetTimings())
      await go.click()
      await button(/^stop and keep best$/i).evaluate((b) => b.click())
      await p.waitForFunction(() => timings.saved || timings.error)
      const stopped = await p.evaluate(() => timings)
      assert(!stopped.error, stopped.error)
      assert(
        stopped.partial && stopped.result.length,
        'Stop did not save partial results'
      )
      // TypeScript discards busy children on Stop. Rust drains and reuses them.
      const retained = await liveWorkers()
      assert(retained.length && retained.every((id) => pool.includes(id)))
      if (wasm) assert.deepEqual(retained, pool, 'Stop disposed pooled workers')
      edit.retained = retained.length
      edit.kept = stopped.result.length

      await p.evaluate(() => window.resetTimings())
      await go.click()
      await p.waitForFunction(() => timings.progress)
      await button(/^cancel$/i).evaluate((b) => b.click())
      await go.waitFor()
      assert.equal(await p.evaluate(() => timings.saved), undefined)
      await checkCancelled()
      edit.cancel = await p.evaluate(() => timings.terminated - timings.cancel)
    }
    assert.equal(
      wasmRequests - previousRequests,
      Number(wasm),
      'Unexpected reload of WASM'
    )
    console.log({ interaction: edit })
    return results
  } finally {
    await cdp.detach()
    await p.context().close()
  }
}

async function profileScroll(page, count) {
  await page.getByRole('button', { name: 'Edit Disc' }).first().waitFor()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const metrics = async () => {
    const { metrics } = await cdp.send('Performance.getMetrics')
    return Object.fromEntries(metrics.map(({ name, value }) => [name, value]))
  }
  const result = {}
  for (const pass of ['first', 'repeat']) {
    const start = await metrics()
    const stats = await page.evaluate(async (count) => {
      const buttons = [
        ...document.querySelectorAll('button[aria-label="Edit Disc"]'),
      ]
      const tops = buttons.map((b) => b.getBoundingClientRect().top)
      const columns = tops.findIndex((top) => top > tops[0])
      if (columns <= 0) throw Error('Expected at least two rows')
      const pitch = tops[columns] - tops[0]
      const end =
        tops[0] + (Math.ceil(count / columns) - 1) * pitch - innerHeight + 50
      const frame = () => new Promise(requestAnimationFrame)
      const gaps = []
      let blocking = 0
      const observer = new PerformanceObserver((list) => {
        for (const task of list.getEntries()) blocking += task.duration - 50
      })
      observer.observe({ type: 'longtask' })
      const start = await frame()
      let last = start
      for (const target of [end, 0]) {
        while (Math.abs(scrollY - target) > 1) {
          scrollBy(
            0,
            Math.sign(target - scrollY) *
              Math.min(4 * pitch, Math.abs(target - scrollY))
          )
          const now = await frame()
          if (now - start > 120000) throw Error('Inventory stopped scrolling')
          gaps.push(now - last)
          last = now
        }
        await frame()
        await frame()
      }
      observer.disconnect()
      gaps.sort((a, b) => a - b)
      return {
        p95: Math.round(gaps[Math.floor(0.95 * gaps.length)]),
        blocking: Math.round(blocking),
      }
    }, count)
    const stop = await metrics()
    await cdp.send('HeapProfiler.collectGarbage')
    const { JSHeapUsedSize, Nodes } = await metrics()
    Object.assign(result, {
      [`${pass}FrameP95Ms`]: stats.p95,
      [`${pass}BlockingMs`]: stats.blocking,
      [`${pass}TaskMs`]: Math.round(
        (stop.TaskDuration - start.TaskDuration) * 1000
      ),
      [`${pass}HeapMiB`]: Math.round(JSHeapUsedSize / 2 ** 20),
      [`${pass}Nodes`]: Nodes,
    })
  }
  return result
}

async function measureRoutes(browser) {
  const results = []
  for (let i = 0; i < repeats; i++) {
    const row = {}
    for (const route of ['optimize', 'direct', 'settings', 'discs']) {
      const { home, block, ...rest } = await measureRoute(browser, route)
      if (route === 'optimize') Object.assign(row, { home, block })
      Object.assign(row, rest)
    }
    results.push(row)
  }
  return results
}

async function main() {
  assert(
    [
      'routes',
      'payload',
      'grouped',
      'five-hits',
      'rainbow',
      'partitioned',
      'scroll',
      'filters',
    ].includes(mode)
  )
  const browser = await chromium.launch({
    channel: 'chrome',
    chromiumSandbox: true,
  })
  const server = createServer(serveWorker)
  try {
    if (['grouped', 'partitioned', 'rainbow', 'five-hits'].includes(mode)) {
      server.listen(0, '127.0.0.1')
      await once(server, 'listening')
      root = `http://127.0.0.1:${server.address().port}/`
    }
    console.log({ browser: browser.version(), mode, count })
    if (mode === 'payload') return await measurePayload(browser)
    let results
    if (mode === 'filters') {
      results = await measureFilters(browser)
    } else if (mode === 'scroll') {
      results = []
      for (let i = 0; i < repeats; i++) {
        const page = await open(browser, '#/discs')
        results.push(await profileScroll(page, count))
        await page.context().close()
      }
    } else {
      results =
        mode === 'routes'
          ? await measureRoutes(browser)
          : await measureSearch(
              browser,
              !wasmDirectory && process.env.ZZZ_WASM !== '0'
            )
    }
    report(results)
    if (wasmDirectory) {
      assert(results[0].builds, 'Pass a Search mode for a WASM comparison')
      dir = resolve(wasmDirectory)
      console.log('Rust WASM')
      const rust = await measureSearch(browser, true)
      assert.deepEqual(
        rust[0].builds,
        results[0].builds,
        'Ranked builds differ'
      )
      report(rust)
    }
  } finally {
    server.close()
    await browser.close()
  }
}
function report(results) {
  if (results[0].scores) console.log({ scores: results[0].scores })
  const samples = results.slice(repeats >= 3 ? 2 : 0)
  const medians = {}
  for (const key of Object.keys(samples[0])) {
    if (key === 'scores' || key === 'builds') continue
    const values = samples.map((row) => row[key]).sort((a, b) => a - b)
    assert(values.every(Number.isFinite), key)
    medians[key] = values[Math.floor(values.length / 2)]
  }
  console.table(medians)
}
main()
