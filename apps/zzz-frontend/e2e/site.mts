import { test as base, expect, type Locator, type Page } from '@playwright/test'
import { seed } from './seed.mjs'
import { serveBuild } from './server.mjs'

const notes = 'Release notes from the test'

/** Every page, with something that only this page shows. */
export const pages = {
  Home: { path: '/', shows: (page) => page.getByText(notes) },
  Discs: { path: '/discs', shows: button('Add disc') },
  Characters: { path: '/characters', shows: button('Add Character') },
  'W-Engines': { path: '/wengines', shows: button('Add W-Engine') },
  // The seeded target. It appears once the saved squads have been validated.
  Optimize: { path: '/optimize', shows: button(/Basic Attack: Turbo Volt/) },
  Settings: {
    path: '/settings',
    shows: (page) => page.getByText('Current Database'),
  },
} satisfies Record<string, { path: string; shows: (page: Page) => Locator }>
const titles: Record<PageName, string> = {
  Home: 'Zenless Optimizer',
  Discs: 'Discs - Zenless Optimizer',
  Characters: 'Characters - Zenless Optimizer',
  'W-Engines': 'W-Engines - Zenless Optimizer',
  // The seeded Agent
  Optimize: 'Optimize - Anby - Zenless Optimizer',
  Settings: 'Settings - Zenless Optimizer',
}
export type PageName = keyof typeof pages
export const pageNames = Object.keys(pages) as PageName[]

function button(name: string | RegExp) {
  return (page: Page) => page.getByRole('button', { name }).first()
}

class Site {
  /** Everything that went wrong, across pages and reloads. */
  readonly problems: string[] = []
  private visiting = 'Before the first page'

  constructor(
    readonly page: Page,
    readonly url: string,
    private readonly quietFor: () => number
  ) {}

  report(problem: string) {
    const line = `${this.visiting}: ${problem}`
    if (!this.problems.includes(line)) this.problems.push(line)
  }

  /** Opens a page by its address, or by one below it, like a bookmark or a reload. */
  async open(name: PageName, address: string = pages[name].path) {
    this.visiting = address === pages[name].path ? name : address
    await this.page.goto(`${this.url}#${address}`)
    await this.expectShown(name)
  }

  /** The addresses in the header, without the site's own part. */
  async headerPaths() {
    const hrefs = await this.page
      .getByRole('banner')
      .locator('a[href^="#/"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')))
    return [...new Set(hrefs.map((href) => href?.slice(1)))]
  }

  async openFromHeader(name: PageName) {
    // Hovering the link already loads the page.
    this.visiting = name
    await this.page
      .getByRole('banner')
      .locator(`a[href="#${pages[name].path}"]`)
      .click()
    await this.expectShown(name)
  }

  /** Runs the search for the seeded target, on the open Optimize page. */
  async search() {
    this.visiting = 'Optimize (search)'
    const { page } = this
    // From Setup, a click before the target is ready would start nothing. This
    // panel appears once it is known whether a search can start.
    await page.getByRole('tab', { name: 'Optimize & Builds' }).click()
    await expect(
      page.getByRole('region', { name: 'Search controls' })
    ).toBeVisible()
    await page.getByRole('button', { name: 'Optimize', exact: true }).click()
    await expect(
      page.getByRole('status').filter({ hasText: /^[1-9]\d* builds? found$/ }),
      'The search should find a build'
    ).toBeVisible()
    await this.settle()
  }

  private async expectShown(name: PageName) {
    await expect(
      pages[name].shows(this.page),
      `${name} should appear`
    ).toBeVisible()
    await expect(this.page).toHaveTitle(titles[name])
    await this.settle()
  }

  /**
   * Waits until the site has requested nothing for a moment, counted from now.
   * This notices what fails just after the awaited content has appeared, and
   * puts it down to the right page. Playwright's `networkidle` happens once per
   * document, so on a slow machine it can be over before the content appears.
   */
  async settle() {
    const start = performance.now()
    await expect
      .poll(() => Math.min(this.quietFor(), performance.now() - start), {
        message: 'The requests of the site should finish',
        intervals: [50],
      })
      .toBeGreaterThanOrEqual(500)
    // The page can still answer, so its errors up to here have arrived.
    await this.page.evaluate(() => {})
  }
}

export const test = base.extend<{ site: Site }>({
  site: async ({ context, page }, use) => {
    let site: Site | undefined
    const server = await serveBuild((path) => site?.report(`404 for ${path}`))
    const { origin } = new URL(server.url)
    site = new Site(page, server.url, server.quietFor)
    const report = site.report.bind(site)

    context.on('weberror', (error) =>
      report(`uncaught ${error.error().stack ?? error.error()}`)
    )
    context.on('console', (message) => {
      if (message.type() !== 'error') return
      report(`console error: ${message.text()} (${message.location().url})`)
    })
    context.on('requestfailed', (request) => {
      const reason = request.failure()?.errorText
      // The browser stops what it no longer needs when it leaves a page.
      if (reason === 'net::ERR_ABORTED') return
      report(`${reason} for ${request.url()}`)
    })

    // Nothing here may depend on another site being up.
    await context.route(
      (url) => url.origin !== origin,
      (route) =>
        route.fulfill({
          headers: { 'Access-Control-Allow-Origin': '*' },
          json: { body: notes },
        })
    )
    // Only fills an empty storage, so a reload keeps what the app saved.
    await context.addInitScript((entries) => {
      // A new tab starts with an empty page, which has no storage.
      if (location.protocol === 'about:' || localStorage.length) return
      for (const [key, value] of Object.entries(entries))
        localStorage.setItem(key, JSON.stringify(value))
    }, seed)

    await use(site)
    // Closing the server cuts off open requests, which is not a problem.
    const problems = [...site.problems]
    await server.close()
    if (problems.length)
      throw new Error(
        `The built site has problems:\n${problems.map((line) => `- ${line}`).join('\n')}`
      )
  },
})
export { expect }
