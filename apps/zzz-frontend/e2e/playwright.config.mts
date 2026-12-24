import { resolve } from 'node:path'
import { defineConfig } from '@playwright/test'

// Outside `dist/apps`, so nothing from here can be deployed with the site.
const outputDir = resolve(import.meta.dirname, '../../../dist/e2e')

export default defineConfig({
  testDir: import.meta.dirname,
  outputDir,
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  // A test that only passes on a second attempt has found something.
  retries: 0,
  // Generous, as a shared machine can be slow. Passing tests never wait for it.
  timeout: 120_000,
  expect: { timeout: 45_000 },
  reporter: process.env['CI'] ? [['list'], ['github']] : 'list',
  use: {
    browserName: 'chromium',
    locale: 'en-US',
    viewport: { width: 1500, height: 950 },
    screenshot: 'only-on-failure',
    launchOptions: {
      // `site.mts` answers the requests to other hosts. Without DNS, nothing it
      // doesn't see can get out either, such as a preconnect.
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
    },
  },
})
