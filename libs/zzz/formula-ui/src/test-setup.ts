// Locale JSON is served by the app and is not reachable under jsdom. Answer those
// requests with a 404 so i18next-http-backend fails fast instead of treating the
// unresolvable relative URL as a network error and retrying for several seconds.
const realFetch = globalThis.fetch
globalThis.fetch = (input, init) =>
  String(input instanceof Request ? input.url : input).includes('/locales/')
    ? Promise.resolve(new Response(null, { status: 404 }))
    : realFetch(input, init)
