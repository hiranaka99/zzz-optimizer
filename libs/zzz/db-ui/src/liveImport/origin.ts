// An http(s) origin as browsers serialize it.
export const originPattern = /^https?:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*(:\d{1,5})?$/

/**
 * Whether a page at `origin` can try Live Import. ZZZ-Fetcher decides which
 * sites may connect: its built-in ones always, others only if the player starts
 * it with `--allow-origin`.
 */
export function isLiveImportOrigin(origin: string) {
  return originPattern.test(origin)
}

/**
 * Sites that ZZZ-Fetcher always allows: its `ALLOWED_ORIGINS`.
 * https://github.com/hiranaka99/ZZZ-Fetcher/blob/v1.9.0/crates/live-import-contract/src/lib.rs
 */
export function isBuiltInLiveImportOrigin(origin: string) {
  return (
    origin === 'https://hiranaka99.github.io' ||
    origin === 'http://localhost:4200' ||
    origin === 'http://localhost:4300'
  )
}
