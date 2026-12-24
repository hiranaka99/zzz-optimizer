import { loadBackupCodec } from '@genshin-optimizer/common/util'
import { type ComponentType, createElement, lazy } from 'react'

// React.lazy and speculative navigation share the browser's module cache.
const imports = {
  '/': () => import('@genshin-optimizer/zzz/page-home'),
  '/characters': () => import('@genshin-optimizer/zzz/page-characters'),
  '/discs': () => import('@genshin-optimizer/zzz/page-discs'),
  '/optimize': () => import('@genshin-optimizer/zzz/page-optimize'),
  '/settings': async () => {
    const [page] = await Promise.all([
      import('@genshin-optimizer/zzz/page-settings'),
      loadBackupCodec(),
    ])
    return page
  },
  '/wengines': () => import('@genshin-optimizer/zzz/page-wengines'),
}

export function lazyPage(path: keyof typeof imports) {
  const load = imports[path] as unknown as () => Promise<{
    default: ComponentType
  }>
  const create = () =>
    lazy(() =>
      load().catch((cause) => {
        failedPages.add(renew)
        throw new PageLoadError('Could not load the page', { cause })
      })
    )
  const renew = () => {
    Page = create()
  }
  let Page = create()
  return () => createElement(Page)
}

// React.lazy keeps a failed import for good. Replace it only once its error is
// shown: React renders the page again before that, and would import in a loop.
const failedPages = new Set<() => void>()
export function renewFailedPages() {
  for (const renew of failedPages) renew()
  failedPages.clear()
}

class PageLoadError extends Error {}

// How Chrome, Firefox and Safari report a missing script, and Vite missing CSS.
const missingFile =
  /dynamically imported module|Importing a module script failed|not a valid JavaScript MIME type|Unable to preload CSS/i

/**
 * Whether the app's own code is missing: a page, or a part that a page loads
 * later. The browser doesn't mark those errors, so go by their text.
 */
export function isLoadError(error: unknown) {
  return (
    error instanceof PageLoadError ||
    (error instanceof Error && missingFile.test(error.message))
  )
}

export function prefetchRoute(path: string) {
  const route = path.match(/^\/[^/?#]*/)?.[0] ?? '/'
  if (!Object.hasOwn(imports, route)) return
  // A speculative failure shouldn't break the current page. Navigation
  // still goes through React.lazy and handles import failures normally.
  void imports[route as keyof typeof imports]().catch(() => {})
}
