import { expect, pageNames, pages, test } from './site.mjs'

for (const name of pageNames)
  test(`${name} opens by its address`, async ({ site }) => {
    await site.open(name)
  })

test('Every page opens from the header', async ({ site }) => {
  await site.open('Settings')
  expect(
    (await site.headerPaths()).sort(),
    'The page list in site.mts should match the header'
  ).toEqual(pageNames.map((name) => pages[name].path).sort())
  for (const name of pageNames) await site.openFromHeader(name)
})

test('Optimize goes on to the address of the Agent used last', async ({
  site,
}) => {
  await site.open('Home')
  await site.openFromHeader('Optimize')
  await expect(site.page).toHaveURL(`${site.url}#/optimize/Anby`)
  await site.page.goBack()
  await expect(site.page).toHaveURL(`${site.url}#/`)
})

test('The Optimize page of an Agent opens by its address', async ({ site }) => {
  await site.open('Optimize', '/optimize/Anby')
  await site.page.reload()
  await expect(pages.Optimize.shows(site.page)).toBeVisible()
  await site.settle()
})

test('An unknown address says so', async ({ site }) => {
  const { page } = site
  await page.goto(`${site.url}#/unknown`)
  await expect(
    page.getByRole('heading', { name: 'Page not found' })
  ).toBeVisible()
  await site.settle()
})

test('Search loads its engine on demand and finds a build', async ({
  site,
}) => {
  const modules: string[] = []
  site.page.context().on('response', (response) => {
    const path = new URL(response.url()).pathname
    if (/\/zzz_search-[\w-]+\.wasm$/.test(path)) modules.push(path)
  })
  await site.open('Optimize')
  expect(modules).toHaveLength(0)
  await site.search()
  expect(modules).toHaveLength(process.env['ZZZ_WASM'] === '0' ? 0 : 1)
})

test('Selected discs are compared for each agent', async ({ site }) => {
  const { page } = site
  await site.open('Discs')
  // The links below have to open their Agent, whichever was used last.
  await page.evaluate(() => {
    const meta = JSON.parse(localStorage.getItem('zzz_dbMeta')!)
    meta.optCharKey = 'Billy'
    localStorage.setItem('zzz_dbMeta', JSON.stringify(meta))
  })
  await page.reload()
  await page.getByRole('button', { name: 'Select discs' }).click()
  for (const checkbox of (await page.getByRole('checkbox').all()).slice(0, 2)) {
    // With the keyboard
    await checkbox.focus()
    await page.keyboard.press('Space')
  }
  await page.getByRole('button', { name: 'Upgrade candidates' }).press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Upgrade candidates' })
  await expect(dialog.getByRole('status')).toHaveText(
    /^2 discs checked for 1 agent\./
  )
  const link = dialog
    .getByRole('link', { name: 'Open Anby in Optimize' })
    .first()
  const target = /Basic Attack: Turbo Volt/
  const newTab = page.context().waitForEvent('page')
  await link.click({ button: 'middle' })
  const tab = await newTab
  await expect(tab.getByRole('button', { name: target }).first()).toBeVisible()
  await site.settle()
  await tab.close()

  await link.click()
  await expect(page.getByRole('button', { name: target }).first()).toBeVisible()
  await site.settle()
})

test('A long list of discs scrolls without gaps', async ({ site }) => {
  const { page } = site
  await site.open('Discs')
  await page.evaluate(() => {
    const disc = localStorage.getItem('zzz_disc_0')!
    for (let i = 100; i < 500; i++) localStorage.setItem(`zzz_disc_${i}`, disc)
  })
  await page.reload()
  const cards = page.locator('[aria-setsize][aria-posinset]')
  const total = Number(await cards.first().getAttribute('aria-setsize'))
  expect(total).toBeGreaterThan(400)
  const card = (position: number) =>
    page.locator(`[aria-setsize="${total}"][aria-posinset="${position}"]`)

  await page.keyboard.press('End')
  await expect(card(total)).toBeInViewport()
  await expect(card(1)).toHaveCount(0)
  await page.keyboard.press('Home')
  await expect(card(1)).toBeInViewport()

  // Only the cards near the screen are on the page. Go down half a screen
  // at a time and collect the ones in view.
  const seen = await page.evaluate(async () => {
    const seen = new Set<number>()
    for (let last = -1; last !== scrollY; scrollBy(0, innerHeight / 2)) {
      last = scrollY
      await new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done))
      )
      for (const card of document.querySelectorAll('[aria-posinset]')) {
        const { top, bottom } = card.getBoundingClientRect()
        if (bottom > 0 && top < innerHeight)
          seen.add(Number(card.getAttribute('aria-posinset')))
      }
    }
    return seen.size
  })
  expect(seen).toBe(total)
})

test('The icons load and the addresses name this site', async ({ site }) => {
  const { page } = site
  await site.open('Home')

  // A browser doesn't load any of these on a normal visit.
  const icons = await page
    .locator('link[rel~="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href))
  expect(icons).not.toEqual([])

  const manifestUrl = await page
    .locator('link[rel="manifest"]')
    .evaluate((link) => (link as HTMLLinkElement).href)
  const manifest = await (await page.request.get(manifestUrl)).json()
  expect(manifest.icons).not.toEqual([])
  for (const { src } of manifest.icons)
    icons.push(new URL(src, manifestUrl).href)

  for (const icon of icons) {
    const { pathname } = new URL(icon)
    const status = (await page.request.get(icon)).status()
    expect.soft(status, `The icon ${pathname} should load`).toBe(200)
  }

  expect(manifest.start_url, 'The manifest needs a start_url').toBeDefined()
  // Resolves against the address of the manifest, like in the browser.
  const start = new URL(manifest.start_url, manifestUrl).href
  expect(start, 'The app should start at its own address').toBe(site.url)

  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    'content',
    'https://hiranaka99.github.io/zzz-optimizer/'
  )
})
