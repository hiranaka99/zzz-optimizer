import { configure } from '@testing-library/react'
import { vi } from 'vitest'

// A first render waits for sheet imports and translations, then renders the
// whole sheet again. On a busy CI worker that outlasts the default 1s wait.
// Keep the test timeout longer, so a failed wait reports its own error.
configure({ asyncUtilTimeout: 10_000 })
// Sheets that a file loads in `beforeAll` took over 10s, the default limit, next
// to the other suites (#679), against under 3s without them.
vi.setConfig({ testTimeout: 20_000, hookTimeout: 30_000 })

// Locale JSON is served by the app and is not reachable under jsdom. Answer those
// requests with a 404 so i18next-http-backend fails fast instead of treating the
// unresolvable relative URL as a network error and retrying for several seconds.
const realFetch = globalThis.fetch
globalThis.fetch = (input, init) =>
  String(input instanceof Request ? input.url : input).includes('/locales/')
    ? Promise.resolve(new Response(null, { status: 404 }))
    : realFetch(input, init)
