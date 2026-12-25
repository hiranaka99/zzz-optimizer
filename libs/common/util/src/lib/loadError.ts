// How Chrome, Firefox and Safari report a missing script, and Vite missing CSS.
const missingFile =
  /dynamically imported module|Importing a module script failed|not a valid JavaScript MIME type|Unable to preload CSS/i

export class WorkerLoadError extends Error {
  override name = 'WorkerLoadError'
}

/**
 * Whether the app's own code is missing: a page, a part that a page loads
 * later, or a worker file. The browser doesn't mark those errors, so go by
 * their name or text. Code that loads and then throws is not missing.
 */
export function isLoadError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === 'WorkerLoadError' ||
      missingFile.test(error.message) ||
      isLoadError(error.cause))
  )
}

/**
 * Turns a worker `error` event into a rejection reason. Before the worker has
 * sent any message, an error means its file could not be loaded (for example
 * after a new release removed it).
 */
export function workerErrorReason(
  event: Event | ErrorEvent,
  loaded: boolean
): unknown {
  event.preventDefault?.()
  const error = 'error' in event ? event.error : undefined
  const message = 'message' in event ? event.message : ''
  const detail = error ?? (message ? new Error(message) : undefined)
  if (loaded) return detail ?? new Error('Worker failed')
  return new WorkerLoadError(
    detail instanceof Error
      ? detail.message
      : String(detail ?? 'Worker failed to load'),
    detail ? { cause: detail } : undefined
  )
}
