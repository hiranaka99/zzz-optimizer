// Bundle for Node with esbuild. See docs/zzz-performance.md for the commands.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { resolve, sep } from 'node:path'
import { gzipSync } from 'node:zlib'
import { SandboxStorage } from '@genshin-optimizer/common/database'
import { compressToB64Gzip } from '@genshin-optimizer/common/util'
import { allSpecialtyKeys } from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  maxedDevWengine,
  randomDevDisc,
} from '@genshin-optimizer/zzz/db/devData'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'
import { chromium } from 'playwright-core'
import { checkInventory, profileScroll } from './disc-inventory.mjs'

const [directory, mode = 'routes', size = '2000', runs = '9', workers] =
  process.argv.slice(2)
assert(directory, 'Pass a Vite production output directory')
const dir = resolve(directory)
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
      if (mode === 'wengines') {
        for (let i = 0; i < count; i++)
          db.wengines.new(maxedDevWengine('HellfireGears'))
        db.saveStorage()
        return Object.fromEntries(db.storage.entries)
      }
      for (let i = 0; i < count + (index === 1 ? 0 : index); i++) {
        const disc = randomDevDisc()
        // Make four, five and six copies possible even in a small search.
        if (mode === 'partitioned' && i % 3 === 0)
          disc.setKey = 'BranchBladeSong'
        db.discs.new(disc)
      }
      // Isolate inventory interactions from inactive database hydration.
      if (mode === 'inventory' || mode === 'scroll' || mode === 'filters') {
        db.saveStorage()
        return Object.fromEntries(db.storage.entries)
      }
      db.chars.getOrCreate('Anby')
      const wengineId = db.wengines.new({
        ...maxedDevWengine('HellfireGears'),
        location: 'Anby',
      })
      if (mode === 'backup') {
        const discIds = {}
        for (const [id, disc] of db.discs.entries) discIds[disc.slotKey] ??= id
        db.generatedBuildList.new({
          buildDate: 12345,
          builds: [{ value: 100, wengineId, discIds }],
        })
      }
      if (mode === 'partitioned') {
        db.wengines.new(maxedDevWengine('HellfireGears'))
        db.wengines.new(maxedDevWengine('DemaraBatteryMarkII'))
      }
      db.teams.getOrCreate('Anby')
      db.teams.setFrame0('Anby', {
        ref: {
          sheet: 'Anby',
          name: 'BasicAttackTurboVolt_0',
          dim: 'standardDmg',
        },
      })
      db.teams.setFrameConditional(
        'Anby',
        0,
        'Anby',
        'core_after3rdBasic',
        'Anby',
        null,
        1
      )
      if (mode === 'workspace')
        db.teams.setFrameConditional(
          'Anby',
          0,
          'SteamOven',
          'stacks',
          'Anby',
          null,
          1
        )
      db.teams.setTeammateOptConfigId(
        'Anby',
        'Anby',
        db.optConfigs.new({ maxBuildsToShow: 5 })
      )
      db.dbMeta.set({ name: `Seed ${index}`, optCharKey: 'Anby' })
      db.saveStorage()
      const entries = Object.fromEntries(db.storage.entries)
      if (mode === 'backup') return entries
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

// Chromium can fetch nested workers outside Playwright's context.route.
// Only serve generated worker scripts here. Other requests use the fixtures.
function serveWorker(req, res) {
  if (!/^\/assets\/workerHandle-[\w-]+\.js$/.test(req.url))
    return res.writeHead(404).end()
  readFile(resolve(dir, req.url.slice(1))).then(
    (js) => res.writeHead(200, { 'Content-Type': 'text/javascript' }).end(js),
    () => res.writeHead(404).end()
  )
}
async function createPage(browser, data, locale) {
  const context = await browser.newContext({
    viewport: { width: 1500, height: 950 },
    locale,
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
        timings.result = JSON.parse(v).builds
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
  const page = await createPage(browser, data, 'en-US')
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

// Hold the first response until its independent sibling is requested. No
// timing threshold or warm module cache can mask a sequential waterfall.
async function checkRouteLoading(browser) {
  const home = await createPage(browser, seed, 'en-US')
  try {
    const markdown = home.waitForRequest(/\/ReleaseMarkdown-[^/]+\.js$/)
    await home.route('**/release/**', async (route) => {
      await markdown
      await route.fallback()
    })
    await home.goto(root, { waitUntil: 'domcontentloaded' })
    await markdown
    await ready(home, 'Release fixture')
    const homeUrl = home.url()
    for (const [hash, action] of [
      ['/discs', 'hover'],
      ['/settings', 'focus'],
    ]) {
      const tab = home.locator(`[role="tab"][href$="#${hash}"]`)
      const request = home.waitForRequest((r) => r.resourceType() === 'script')
      await tab[action]()
      await request
      assert.equal(home.url(), homeUrl)
    }
  } finally {
    await home.context().close()
  }
  const editor = await createPage(browser, seed, 'en-US')
  try {
    const roster = editor.waitForRequest(/\/RosterEditor-[^/]+\.js$/)
    await editor.route('**/ValidatedTeams-*.js', async (route) => {
      await roster
      await route.fallback()
    })
    const requests = new Set()
    editor.on('request', (request) =>
      requests.add(new URL(request.url()).pathname)
    )
    await editor.goto(`${root}#/characters/Anby`, {
      waitUntil: 'domcontentloaded',
    })
    await roster
    await editor.getByRole('button', { name: 'Delete Character' }).waitFor()
    assert(
      ![...requests].some((path) => /\/HellfireGears-[^/]+\.js$/.test(path)),
      'Roster editor loaded W-Engine UI'
    )
  } finally {
    await editor.context().close()
  }
}

// Include dynamic imports that a static manifest walk can't see. Open each
// destination in a new context so earlier routes don't warm its dependencies.
async function measurePayload(browser) {
  await checkRouteLoading(browser)
  const rows = {}
  for (const [hash, marker] of destinations) {
    const page = await createPage(browser, seed, 'en-US')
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
      rows[hash] = await bytes(files.difference(home))
    } finally {
      await page.context().close()
    }
  }
  console.table(rows)
}

async function checkLocaleAssets() {
  const locales = resolve(dir, 'assets/locales')
  const files = await readdir(locales, { recursive: true })
  for (const file of files) {
    if (!file.endsWith('.json')) continue
    assert.match(
      file.split(sep).join('/'),
      /^(?:en\/(?:(?:bangboo|char|disc|wengine)_.+|tooltips)_gen|(?:de|fr|ko|pt|th|vi)\/common)\.json$/,
      `Unexpected unbundled locale: ${file}`
    )
  }
  assert(existsSync(resolve(locales, 'en/tooltips_gen.json')))
}

async function checkLocale(browser, locale) {
  const p = await createPage(browser, seed, locale)
  const missing = new Set()
  const requests = []
  p.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/assets/locales/'))
      requests.push(path.slice('/assets/locales/'.length))
  })
  let releases = 0
  p.on('response', (response) => {
    const url = new URL(response.url())
    if (url.origin !== new URL(root).origin) return
    if (response.status() === 404) missing.add(url.pathname)
    if (url.pathname.startsWith('/release/')) releases++
  })
  try {
    await p.goto(root)
    await ready(p, 'Release fixture')
    for (const [hash, text] of [...destinations, ['/', 'Release fixture']]) {
      await p.evaluate((route) => {
        location.hash = route
      }, hash)
      await ready(p, text)
      if (hash === '/discs') {
        const label = locale === 'de-DE' ? 'Inventar' : 'Inventory'
        await p
          .locator(`input[role="combobox"][value="${label}"]`)
          .first()
          .waitFor()
      }
    }
    assert.deepEqual(
      [...missing],
      [],
      `${locale} missing resources: ${[...missing]}`
    )
    assert.equal(releases, 1, `${locale} release requests`)
    assert.deepEqual(
      requests.sort(),
      [
        ...(locale === 'de-DE' ? ['de/common.json'] : []),
        'en/char_Anby_gen.json',
        'en/wengine_HellfireGears_gen.json',
      ],
      `${locale} should fetch only active team text and available translations before hover: ${requests}`
    )
  } finally {
    await p.context().close()
  }
}

async function checkWengines(page) {
  assert(count >= 500, 'Use at least 500 W-Engines')
  const card = (i) =>
    page.locator(`[aria-setsize="${count}"][aria-posinset="${i}"]`)
  await ready(page, 'Add W-Engine')
  await page.keyboard.press('End')
  await card(count).waitFor()
  assert.equal(await card(1).count(), 0, 'First row should have unmounted')
  const picker = card(count).getByRole('combobox')
  const edit = (i) =>
    card(i).getByRole('button', { name: /^Edit Hellfire Gears,/ })
  const previous = edit(count - 1)
  const name = card(count).getByRole('button', {
    name: 'Hellfire Gears',
    exact: true,
  })
  const focused = (locator) =>
    locator.evaluate((el) => el === document.activeElement)
  await previous.focus()
  await page.keyboard.press('Tab')
  assert(await focused(name))
  await page.keyboard.press('Tab')
  await page.waitForFunction(
    () => document.activeElement?.getAttribute('role') === 'combobox'
  )
  assert(await focused(picker))
  await page.keyboard.press('Shift+Tab')
  assert(await focused(name))
  await page.keyboard.press('Shift+Tab')
  assert(await focused(previous))
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('ArrowDown')
  await page.getByRole('option', { name: 'Inventory' }).waitFor()
  await page.keyboard.type('Anby')
  await page.keyboard.press('Enter')
  assert.equal(await picker.inputValue(), 'Anby')
  const lock = card(count).getByRole('button', {
    name: /^Lock Hellfire Gears,/,
  })
  assert.equal(await lock.getAttribute('aria-pressed'), 'false')
  await lock.click()
  assert.equal(await lock.getAttribute('aria-pressed'), 'true')
  await page.setViewportSize({ width: 390, height: 900 })
  assert.equal(await lock.getAttribute('aria-pressed'), 'true')
  assert.equal(await picker.inputValue(), 'Anby')
  const start = await edit(count).evaluate((button) => {
    const now = performance.now()
    button.click()
    return now
  })
  const editor = page.getByRole('dialog', { name: 'Edit W-Engine' })
  const visible = await page.waitForFunction(
    () =>
      document.querySelector('[role="dialog"]')?.getClientRects().length &&
      performance.now()
  )
  await editor.waitFor()
  console.log(
    'First editor visible (ms)',
    Math.round((await visible.jsonValue()) - start)
  )
  await page.keyboard.press('Escape')
  await editor.waitFor({ state: 'hidden' })
  await edit(count).waitFor()
  await page.setViewportSize({ width: 1500, height: 950 })
  const add = page.getByRole('button', { name: 'Add W-Engine' })
  const search = page
    .getByRole('dialog', { name: 'Select a W-Engine' })
    .getByRole('textbox')
  await add.click()
  await search.fill('Brimstone')
  await page.keyboard.press('Escape')
  await search.waitFor({ state: 'hidden' })
  await add.click()
  assert.equal(await search.inputValue(), 'Brimstone')
}

async function checkBackup(browser) {
  async function download(page) {
    const pending = page.waitForEvent('download')
    await page
      .getByRole('button', { name: 'Download', exact: true })
      .first()
      .click()
    const file = await pending
    assert(file.url().startsWith('blob:'), 'Expected a Blob download')
    return readFile(await file.path())
  }
  const source = await open(browser, '#/settings')
  const bytes = await download(source)
  await source.context().close()
  assert(bytes.length >= 2_000_000, 'Use a larger test inventory')
  const original = JSON.parse(bytes)
  assert.equal(original.discs.length, count)
  assert.equal(original.characters.length, 1)
  const [list] = original.generatedBuildList
  assert.equal(list?.builds.length, 1, 'Expected one saved build')
  assert.equal(list.builds[0].wengineId, original.wengines[0].id)
  assert.equal(Object.keys(list.builds[0].discIds).length, 6)
  const target = await open(browser, '#/settings', {})
  await target
    .getByRole('button', { name: 'Upload', exact: true })
    .first()
    .click()
  await target.locator('input[type=file]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: bytes,
  })
  await ready(target, 'Merged Total')
  assert(
    await target
      .locator('textarea')
      .evaluateAll((fields) =>
        fields.every((field) => field.value.length === 0)
      ),
    'File was copied into a textarea'
  )
  await target.getByRole('button', { name: 'Update Database' }).click()
  await target.getByText('Database Upload').waitFor({ state: 'hidden' })
  await target.reload()
  const restored = JSON.parse(await download(target))
  const byId = (a, b) => a.id.localeCompare(b.id)
  assert.deepEqual(restored.discs.sort(byId), original.discs.sort(byId))
  assert.deepEqual(restored.wengines, original.wengines)
  assert.deepEqual(restored.characters, original.characters)
  assert.deepEqual(restored.generatedBuildList, original.generatedBuildList)
  assert.deepEqual(restored.teams, original.teams)
  await target.context().close()
  console.log('Restored', bytes.length, 'bytes with', count, 'discs')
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

async function checkWorkspace(browser) {
  const data = { ...seed }
  const cfg = JSON.parse(data.zzz_optConfig_0)
  data.zzz_optConfig_0 = JSON.stringify({
    ...cfg,
    optWengine: true,
    wEngineTypes: allSpecialtyKeys,
  })
  const page = await createPage(browser, data, 'en-US')
  const loaded = new Set()
  const formulaGroups = new Set()
  page.on('request', (request) => {
    const group = /\/wengine-([a-z]+)-[^/]+\.js$/.exec(request.url())
    if (group && allSpecialtyKeys.includes(group[1]))
      formulaGroups.add(group[1])
    const sheet =
      /\/(HellfireGears|SteamOven|DemaraBatteryMarkII)-[^/]+\.js$/.exec(
        request.url()
      )
    if (sheet) loaded.add(sheet[1])
  })
  try {
    await page.goto(`${root}#/optimize`)
    const builds = page.getByRole('tab', { name: /Optimize & Builds/i })
    await builds.click()
    const trigger = page.getByRole('button', { name: /^Target / })
    const saved = await trigger.textContent()
    await trigger.press('Enter')
    const picker = page.getByRole('combobox', { name: 'Search targets' })
    await picker.fill('turbo volt')
    const hits = page.getByRole('listbox').getByRole('option')
    await hits.nth(1).waitFor()
    await picker.press('ArrowDown')
    assert.equal(
      await picker.getAttribute('aria-activedescendant'),
      await hits.nth(1).getAttribute('id')
    )
    await picker.press('Escape')
    await picker.waitFor({ state: 'hidden' })
    assert.equal(await trigger.textContent(), saved)

    await page.getByRole('button', { name: 'W-Engine filters' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByText('Hellfire Gears', { exact: true }).waitFor()
    await dialog.getByText('Steam Oven', { exact: true }).waitFor()
    assert.deepEqual(loaded, new Set(['HellfireGears', 'SteamOven']))
    assert.deepEqual(
      formulaGroups,
      new Set([
        getWengineStat('HellfireGears').type,
        getWengineStat('SteamOven').type,
      ])
    )
    await dialog.getByRole('button', { name: 'Show all W-Engines' }).click()
    const extra = dialog.getByText('Demara Battery Mark II', { exact: true })
    await extra.waitFor()
    assert(loaded.has('DemaraBatteryMarkII'))
    assert.deepEqual(formulaGroups, new Set(allSpecialtyKeys))
    await dialog
      .getByRole('button', { name: 'Show relevant W-Engines' })
      .click()
    await extra.waitFor({ state: 'hidden' })
    await dialog.getByRole('button', { name: 'Close', exact: true }).click()
    await dialog.waitFor({ state: 'hidden' })

    await page.getByRole('button', { name: /^optimize$/i }).click()
    await page.waitForFunction(() => timings.requests > 0)
    await page.getByRole('tab', { name: 'Setup' }).click()
    await page.waitForFunction(() => timings.saved || timings.error, null, {
      timeout: 90000,
    })
    const result = await page.evaluate(() => timings)
    assert(!result.error, result.error)
    assert.equal(result.result.length, 5)
    await builds.click()
    await page
      .getByText(/Build 1:/)
      .first()
      .waitFor()
    const button = (name) => page.getByRole('button', { name, exact: true })
    await button('Expand build 1').click()
    const details = page.getByRole('region', { name: 'Build 1 details' })
    const changes = details.getByRole('list', {
      name: 'Changed stats vs equipped',
    })
    const before = await changes.textContent()
    assert(before)
    const sheet = button('Full calculation sheet for build 1')
    await sheet.click()
    await details.getByText('1st-Hit', { exact: true }).first().waitFor()
    await sheet.click()
    await button('Equip build 1').click()
    // All candidate discs in this fixture are unassigned, so no transfer review.
    const undo = page.getByRole('button', { name: /undo.*build 1.*Anby/i })
    await undo.waitFor()
    await page.getByRole('tab', { name: 'Setup' }).click()
    await undo.click()
    await page.getByText(/restored.*Anby/i).waitFor()
    await builds.click()
    if (await button('Expand build 1').isVisible())
      await button('Expand build 1').click()
    assert.equal(await changes.textContent(), before)

    // The roster editor resolves the same saved target outside Optimize.
    await page.goto(`${root}#/characters`)
    await button('Add Character').click()
    const roster = page.getByRole('dialog', { name: 'Add Character' })
    const search = roster.getByRole('textbox', { name: 'Character Name' })
    await search.fill('Nicole')
    await roster.getByRole('button', { name: /Nicole/ }).waitFor()
    await search.press('Escape')
    await roster.waitFor({ state: 'hidden' })
    await page.getByRole('button', { name: /Anby/ }).click()
    await page.getByRole('button', { name: 'Delete Character' }).waitFor()
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    console.log(
      'Picker, W-Engine previews, background search, build details, equip, undo and roster editor passed'
    )
  } finally {
    await page.context().close()
  }
}

async function measureSearch(browser) {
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

    const results = []
    let rankedIds
    let warm = 0
    for (let i = 0; i < repeats; i++) {
      await p.evaluate(() => window.resetTimings())
      await go.click()
      await p.waitForFunction(() => timings.saved || timings.error, null, {
        timeout: 90000,
      })
      const t = await p.evaluate(() => timings)
      assert(!t.error, t.error)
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
        assert.deepEqual(results[0].scores, scores)
        assert.deepEqual(rankedIds, ids)
      } else {
        rankedIds = ids
        console.log(
          cfg.optWengine ? 'Ranked equipment IDs' : 'Ranked disc IDs',
          JSON.stringify(ids)
        )
      }
      const out = {
        workers: t.workers,
        created: t.created,
        dispatch: t.dispatched - t.start,
        ready: t.ready - t.start,
        progress: t.progress - t.start,
        saved: t.saved - t.start,
        scores,
      }
      results.push(out)
    }
    console.log({ interaction: edit })
    return results
  } finally {
    await p.context().close()
  }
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
      'rainbow',
      'partitioned',
      'workspace',
      'inventory',
      'scroll',
      'filters',
      'locales',
      'wengines',
      'backup',
    ].includes(mode)
  )
  const browser = await chromium.launch()
  const server = createServer(serveWorker)
  try {
    if (['grouped', 'partitioned', 'rainbow', 'workspace'].includes(mode)) {
      server.listen(0, '127.0.0.1')
      await once(server, 'listening')
      root = `http://127.0.0.1:${server.address().port}/`
    }
    console.log({ browser: browser.version(), mode, count })
    if (mode === 'payload') return await measurePayload(browser)
    if (mode === 'workspace') return await checkWorkspace(browser)
    if (mode === 'backup') return await checkBackup(browser)
    if (mode === 'locales') {
      await checkLocaleAssets()
      for (const locale of ['en-US', 'de-DE']) {
        await checkLocale(browser, locale)
        console.log(locale, 'passed')
      }
      return
    }
    if (mode === 'wengines') {
      await checkWengines(await open(browser, '#/wengines'))
      console.log('W-Engine checks passed')
      return
    }
    if (mode === 'inventory') {
      await checkInventory(await open(browser, '#/discs'), count)
      console.log('Inventory checks passed')
      return
    }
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
          : await measureSearch(browser)
    }
    if (results[0].scores) console.log({ scores: results[0].scores })
    const samples = results.slice(repeats >= 3 ? 2 : 0)
    const medians = {}
    for (const key of Object.keys(samples[0])) {
      if (key === 'scores') continue
      const values = samples.map((row) => row[key]).sort((a, b) => a - b)
      assert(values.every(Number.isFinite), key)
      medians[key] = values[Math.floor(values.length / 2)]
    }
    console.table(medians)
  } finally {
    server.close()
    await browser.close()
  }
}
main()
