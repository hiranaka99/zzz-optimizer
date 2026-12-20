// An http(s) origin as browsers serialize it.
export const originPattern = /^https?:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*(:\d{1,5})?$/

/**
 * Whether a page at `origin` can try Live Import. ZZZ-Fetcher decides which
 * sites may connect: the local sites always, others once the player adds them
 * under its Extra Zenless Optimizer sites setting.
 */
export function isLiveImportOrigin(origin: string) {
  return typeof origin === 'string' && originPattern.test(origin)
}

/** Sites ZZZ-Fetcher allows without any setting. */
export function isLocalLiveImportOrigin(origin: string) {
  return (
    origin === 'http://localhost:4200' || origin === 'http://localhost:4300'
  )
}
