import { readFile } from 'node:fs/promises'
import { expect, type Page, test, type WebSocketRoute } from '@playwright/test'
import { serveBuild } from './server.mjs'

const examples = new URL(
  '../../../libs/zzz/db/src/lib/liveImport/examples/',
  import.meta.url
)
async function messages(file: string) {
  const data = await readFile(new URL(file, examples), 'utf8')
  return JSON.parse(data).steps.map(
    ({ message }: { message: object }) => message
  )
}
const initial = await messages('01-initial-connection.json')
const [hello, lease] = initial
const ready = initial.at(-2)
const snapshot = initial.at(-1)
const [delta, unequip] = await messages('03-equipment-swap-and-unequip.json')
const [upgraded] = await messages('04-upgrade-and-progression.json')
const fresh = {
  ...snapshot,
  seq: unequip.seq,
  discs: [...delta.discs.upsert, ...unequip.discs.upsert, snapshot.discs[3]],
  wengines: [...delta.wengines.upsert, ...snapshot.wengines.slice(2)],
}
const latest = {
  ...fresh,
  seq: upgraded.seq,
  discs: [...fresh.discs.slice(0, 3), ...upgraded.discs.upsert],
}

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).first()
const toggle = (page: Page) => page.getByLabel('Live Import', { exact: true })
const status = (page: Page, hasText: string | RegExp) =>
  expect(page.getByRole('status').filter({ hasText })).toBeVisible()

async function approve(page: Page) {
  await status(page, /Review required/)
  await button(page, 'Review inventory').click()
  await button(page, 'Link and import').click()
  await status(page, /^Live\./)
}

type Disc = {
  id: string
  location: string
  lock: boolean
  level: number
  slotKey: string
}
async function download(page: Page): Promise<{ discs: Disc[] }> {
  const file = page.waitForEvent('download')
  await button(page, 'Download').click()
  return JSON.parse(await readFile(await (await file).path(), 'utf8'))
}

type Tab = {
  page: Page
  socket: WebSocketRoute
  clientId: string
  origin: string
}
function send(tab: Tab, frame: object) {
  tab.socket.send(JSON.stringify(frame))
}

// Hold the snapshot back on handover so we can inspect the previous inventory.
function assign(active: Tab, latestSeq: number, standby?: Tab) {
  const grant = {
    ...lease,
    activeClientId: active.clientId,
    activeOrigin: active.origin,
  }
  send(active, { ...grant, role: 'active' })
  send(active, { ...ready, latestSeq })
  if (standby) send(standby, { ...grant, role: 'standby' })
}

test('Live Import protects linked gear and hands over across tabs and sites', async ({
  context,
}) => {
  // Start with empty databases on two separate origins, without the usual site seed.
  const problems: string[] = []
  const missing = (path: string) => problems.push(`404 for ${path}`)
  const local = await serveBuild(missing)
  const other = await serveBuild(missing)
  const tabs: Tab[] = []
  try {
    context.on('weberror', (error) => problems.push(error.error().message))
    const origins = [local, other].map(({ url }) => new URL(url).origin)
    await context.route(
      (url) => !origins.includes(url.origin),
      (route) =>
        route.fulfill({
          json: { body: '' },
          headers: { 'Access-Control-Allow-Origin': '*' },
        })
    )
    async function open(url: string) {
      const page = await context.newPage()
      // Never connect to a real Fetcher, even if the app changes its endpoint.
      await page.routeWebSocket(/.*/, (socket) => {
        expect(socket.url()).toBe('ws://127.0.0.1:23314/ws')
        const clientId = String(tabs.length + 1)
        const tab = { page, socket, clientId, origin: new URL(url).origin }
        tabs.push(tab)
        send(tab, { ...hello, clientId })
      })
      await page.goto(`${url}#/settings`)
      await expect(toggle(page)).toBeVisible()
      return page
    }

    const start = await open(local.url)
    await open(local.url)
    await toggle(start).click()
    // Either socket can win when the opt-in propagates to an open tab.
    await expect.poll(() => tabs.length).toBe(2)
    const [active, standby] = tabs
    const first = active.page
    const second = standby.page
    assign(active, snapshot.seq, standby)
    send(active, snapshot)
    await status(second, active.origin)
    await approve(first)
    const original = await download(first)
    await expect(
      second.getByText(`Linked to ${snapshot.account.id}`)
    ).toBeVisible()
    expect(new Set((await download(second)).discs)).toEqual(
      new Set(original.discs)
    )

    await second.goto(`${local.url}#/discs`)
    await expect(button(second, 'Edit Disc')).toBeDisabled()
    await expect(
      second.getByRole('combobox', { name: /Characters.*Slot/i }).first()
    ).toBeDisabled()
    await expect(
      second.getByText(/turn off Live Import in Settings/i)
    ).toBeVisible()
    await button(second, 'Unlocked').click()
    await second.goto(`${local.url}#/settings`)
    await status(second, active.origin)
    const locked = (await download(second)).discs.find((d) => d.lock)!.id
    const isLocked = (d: Disc) => d.id === locked && d.lock
    await expect
      .poll(async () => (await download(first)).discs.some(isLocked))
      .toBe(true)

    await first.goto(`${local.url}#/wengines`)
    await expect(button(first, 'Add W-Engine')).toBeDisabled()
    await expect(
      first.getByRole('button', { name: /^Edit .*, Level/ }).first()
    ).toBeDisabled()
    await first.goto(`${local.url}#/characters/Anby`)
    await expect(button(first, 'Delete Character')).toBeDisabled()
    await expect(first.getByRole('spinbutton').first()).toBeDisabled()
    await expect(
      first.getByRole('button', { name: /Choose a Drive Disc/ }).first()
    ).toBeDisabled()
    await first.goto(`${local.url}#/settings`)
    await status(first, /^Live\./)
    expect(tabs).toHaveLength(2)

    const uploads = second.getByRole('button', { name: 'Upload', exact: true })
    await button(second, 'Swap').click()
    await status(first, /Switch to slot 1/)
    await expect(uploads.first()).toBeDisabled()
    await expect(uploads.nth(1)).toBeEnabled()
    send(active, delta)
    await button(second, 'Swap').click()
    await status(first, /^Live\./)
    const discId = original.discs.find((d) => d.location === 'Nekomata')!.id
    await expect
      .poll(
        async () =>
          (await download(second)).discs.find((d) => d.id === discId)?.location
      )
      .toBe('Anby')
    const moved = await download(second)
    expect(moved.discs.some(isLocked)).toBe(true)

    await first.close()
    assign(standby, delta.seq)
    await status(second, /Waiting for inventory/)
    send(standby, unequip)
    await status(second, /update was missed/)
    expect((await download(second)).discs).toEqual(moved.discs)
    send(standby, fresh)
    await status(second, /^Live\./)
    expect(
      (await download(second)).discs.filter((d) => d.location)
    ).toHaveLength(2)
    send(standby, upgraded)
    const changed = upgraded.discs.upsert[0]
    await expect
      .poll(
        async () =>
          (await download(second)).discs.find(
            (d) => d.slotKey === changed.slotKey
          )?.level
      )
      .toBe(changed.level)
    const current = await download(second)
    expect(current.discs.some(isLocked)).toBe(true)

    const third = await open(other.url)
    await expect(toggle(third)).not.toBeChecked()
    await toggle(third).click()
    await expect.poll(() => tabs.length).toBe(3)
    const remote = tabs[2]
    send(remote, {
      ...lease,
      role: 'standby',
      activeClientId: standby.clientId,
      activeOrigin: standby.origin,
    })
    await status(third, standby.origin)
    await second.reload()
    await expect.poll(() => tabs.length).toBe(4)
    const reloaded = tabs[3]
    assign(remote, latest.seq, reloaded)
    await status(third, /Waiting for inventory/)
    await status(second, remote.origin)
    send(remote, latest)
    await approve(third)
    expect((await download(third)).discs).toHaveLength(latest.discs.length)
    let released = false
    remote.socket.onClose(() => {
      released = true
    })
    await toggle(third).click()
    await expect.poll(() => released).toBe(true)
    assign(reloaded, latest.seq)
    await status(second, /Waiting for inventory/)
    send(reloaded, latest)
    await status(second, /^Live\./)
    expect(new Set((await download(second)).discs)).toEqual(
      new Set(current.discs)
    )

    send(reloaded, {
      ...delta,
      baseSeq: latest.seq,
      seq: latest.seq + 1,
      discs: { upsert: [{ ...latest.discs[0], unexpected: true }] },
    })
    await status(second, /can't use the data/)
    expect(new Set((await download(second)).discs)).toEqual(
      new Set(current.discs)
    )
    await toggle(second).click()
    await uploads.first().click()
    await second
      .getByRole('textbox')
      .fill(JSON.stringify({ ...current, discs: current.discs.slice(1) }))
    await button(second, 'Update Database').click()
    expect((await download(second)).discs).toHaveLength(
      current.discs.length - 1
    )
    expect(problems).toEqual([])
  } finally {
    await Promise.all([local.close(), other.close()])
  }
})
