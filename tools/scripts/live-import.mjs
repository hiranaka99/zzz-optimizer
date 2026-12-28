// Bundle like profile-zzz.mjs. See docs/live-import.md for the commands.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import initial from '@genshin-optimizer/zzz/db/liveImport/examples/01-initial-connection.json'
import swap from '@genshin-optimizer/zzz/db/liveImport/examples/03-equipment-swap-and-unequip.json'
import upgrade from '@genshin-optimizer/zzz/db/liveImport/examples/04-upgrade-and-progression.json'
import { chromium } from 'playwright-core'
import { WebSocketServer } from 'ws'

const [hello, lease] = initial.steps.map((step) => step.message)
const snapshot = initial.steps.at(-1).message
const ready = initial.steps.at(-2).message
const [delta, unequip] = swap.steps.map((step) => step.message)
const upgraded = upgrade.steps[0].message
const fresh = {
  ...snapshot,
  seq: unequip.seq,
  discs: [...delta.discs.upsert, ...unequip.discs.upsert, snapshot.discs[3]],
  wengines: [...delta.wengines.upsert, ...snapshot.wengines.slice(2)],
}
const dev = 'http://localhost:4200'
const preview = 'http://localhost:4300'

// Hold back the snapshot on promotion so the test can inspect the database
// between the lease and the first inventory.
function fetcher() {
  const server = new WebSocketServer({
    host: '127.0.0.1',
    port: 0,
    path: '/ws',
  })
  const queue = []
  let serial = 0
  let latestSeq = snapshot.seq
  server.on('connection', (socket, request) => {
    const origin = request.headers.origin
    assert([dev, preview].includes(origin))
    const clientId = String(++serial)
    const send = (frame) => {
      if (frame.seq) latestSeq = frame.seq
      socket.send(JSON.stringify(frame))
    }
    const announce = () =>
      send({
        ...lease,
        role: queue[0] === tab ? 'active' : 'standby',
        activeOrigin: queue[0].origin,
        activeClientId: queue[0].clientId,
      })
    const tab = { origin, clientId, send, announce }
    queue.push(tab)
    send({ ...hello, clientId })
    announce()
    send({ ...ready, latestSeq })
    if (queue[0] === tab) send(snapshot)
    socket.on('close', () => {
      const index = queue.indexOf(tab)
      queue.splice(index, 1)
      if (!index && queue.length) {
        for (const next of queue) next.announce()
        queue[0].send({ ...ready, latestSeq })
      }
    })
  })
  return { server, queue }
}

const button = (page, name) =>
  page.getByRole('button', { name, exact: true }).first()
const toggle = (page) => page.getByLabel('Live Import', { exact: true }).click()
const status = (page, text) =>
  page.getByRole('status').filter({ hasText: text }).waitFor()
async function approve(page) {
  await status(page, /Review required/)
  await button(page, 'Review inventory').click()
  await button(page, 'Link and import').click()
  await status(page, /^Live\./)
}
async function download(page) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Download').click(),
  ])
  const data = []
  for await (const chunk of await file.createReadStream()) data.push(chunk)
  return JSON.parse(Buffer.concat(data).toString())
}

async function run() {
  const { server, queue } = fetcher()
  await once(server, 'listening')
  let browser
  const sites = []
  try {
    const { preview: serve } = await import('vite')
    for (const port of [4200, 4300])
      sites.push(
        await serve({
          configFile: false,
          build: { outDir: 'dist/apps/zzz-frontend' },
          preview: { host: 'localhost', port, strictPort: true },
        })
      )
    browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL })
    const context = await browser.newContext({ locale: 'en-US' })
    // Keep an installed Fetcher running. Only redirect its exact endpoint in
    // this isolated context, retaining real WebSockets and browser origins.
    await context.addInitScript((port) => {
      window.WebSocket = class extends WebSocket {
        constructor(url, protocols) {
          super(
            url === 'ws://127.0.0.1:23314/ws'
              ? `ws://127.0.0.1:${port}/ws`
              : url,
            protocols
          )
        }
      }
    }, server.address().port)
    const errors = []
    context.on('weberror', (error) => errors.push(error.error()))
    await context.route('https://**/*', (route) => route.abort())
    async function open(origin) {
      const page = await context.newPage()
      page.setDefaultTimeout(10000)
      await page.goto(`${origin}/#/settings`)
      await page.getByLabel('Live Import', { exact: true }).waitFor()
      return page
    }
    const tabs = [await open(dev), await open(dev)]
    await toggle(tabs[0])
    // Either socket can win when the opt-in propagates to an open tab.
    const first = await Promise.race(
      tabs.map(async (page) => {
        await status(page, /Review required/)
        return page
      })
    )
    const second = tabs.find((page) => page !== first)
    const active = queue[0].clientId
    await status(second, dev)
    await approve(first)
    const original = await download(first)
    await second.getByText(`Linked to ${snapshot.account.id}`).waitFor()
    assert.deepEqual(
      new Set((await download(second)).discs),
      new Set(original.discs)
    )
    assert.equal(queue.length, 2)
    assert.equal(queue[0].clientId, active)
    await second.goto(`${dev}/#/discs`)
    const edit = button(second, 'Edit Disc')
    await edit.waitFor()
    assert(await edit.isDisabled())
    assert(
      await second
        .getByRole('combobox', { name: /Characters.*Slot/i })
        .first()
        .isDisabled()
    )
    await second.getByText(/turn off Live Import in Settings/i).waitFor()
    await second
      .getByRole('button', { name: 'Unlocked', exact: true })
      .first()
      .click()
    await second.goto(`${dev}/#/settings`)
    await status(second, dev)
    assert((await download(second)).discs.some((item) => item.lock))
    assert((await download(first)).discs.some((item) => item.lock))
    await first.goto(`${dev}/#/wengines`)
    const add = button(first, 'Add W-Engine')
    await add.waitFor()
    assert(await add.isDisabled())
    assert(
      await first
        .getByRole('button', { name: /^Edit .*, Level/ })
        .first()
        .isDisabled()
    )
    await first.goto(`${dev}/#/characters/Anby`)
    const remove = button(first, 'Delete Character')
    await remove.waitFor()
    assert(await remove.isDisabled())
    assert(await first.getByRole('spinbutton').first().isDisabled())
    assert(
      await first
        .getByRole('button', { name: /Choose a Drive Disc/ })
        .first()
        .isDisabled()
    )
    await first.goto(`${dev}/#/settings`)
    await status(first, /^Live\./)
    assert.equal(queue[0].clientId, active)
    const uploads = second.getByRole('button', { name: 'Upload', exact: true })
    await button(second, 'Swap').click()
    await status(first, /Switch to slot 1/)
    assert(await uploads.nth(0).isDisabled())
    assert(await uploads.nth(1).isEnabled())
    queue[0].send(delta)
    await button(second, 'Swap').click()
    await status(first, /^Live\./)
    const discId = original.discs.find((d) => d.location === 'Nekomata').id
    async function untilInventory(page, check) {
      for (let attempt = 0; attempt < 10; attempt++) {
        const result = await download(page)
        if (check(result)) return result
      }
      assert.fail('Expected inventory did not arrive')
    }
    const moved = await untilInventory(
      second,
      (result) => result.discs.find((d) => d.id === discId)?.location === 'Anby'
    )
    assert(moved.discs.some((d) => d.lock))
    await first.close()
    await status(second, /Waiting for inventory/)
    queue[0].send(unequip)
    await status(second, /update was missed/)
    assert.deepEqual((await download(second)).discs, moved.discs)
    queue[0].send(fresh)
    await status(second, /^Live\./)
    assert.equal(
      (await download(second)).discs.filter((d) => d.location).length,
      2
    )
    queue[0].send(upgraded)
    const current = await untilInventory(second, (db) =>
      db.discs.some((item) => item.level === upgraded.discs.upsert[0].level)
    )
    assert(current.discs.some((d) => d.lock))
    const other = await open(preview)
    assert.equal(
      await other.getByLabel('Live Import', { exact: true }).isChecked(),
      false
    )
    await toggle(other)
    await status(other, dev)
    await second.reload()
    await status(other, /Waiting for inventory/)
    await status(second, preview)
    const latest = {
      ...fresh,
      seq: upgraded.seq,
      discs: [...fresh.discs.slice(0, 3), ...upgraded.discs.upsert],
    }
    queue[0].send(latest)
    await approve(other)
    assert.equal((await download(other)).discs.length, latest.discs.length)
    await toggle(other)
    await status(second, /Waiting for inventory/)
    queue[0].send(latest)
    await status(second, /^Live\./)
    assert.deepEqual(
      new Set((await download(second)).discs),
      new Set(current.discs)
    )
    queue[0].send({
      ...delta,
      baseSeq: latest.seq,
      seq: latest.seq + 1,
      discs: { upsert: [{ ...latest.discs[0], unexpected: true }] },
    })
    await status(second, /can't use the data/)
    assert.deepEqual(
      new Set((await download(second)).discs),
      new Set(current.discs)
    )
    await toggle(second)
    await uploads.first().click()
    await second
      .getByRole('textbox')
      .fill(JSON.stringify({ ...current, discs: current.discs.slice(1) }))
    await button(second, 'Update Database').click()
    assert.equal(
      (await download(second)).discs.length,
      current.discs.length - 1
    )
    assert.deepEqual(errors, [])
    console.log('Live Import handover and linked inventory checks passed')
  } finally {
    await browser?.close()
    server.close()
    await Promise.all(sites.map((site) => site.close()))
  }
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
