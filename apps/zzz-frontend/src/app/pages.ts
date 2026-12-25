import { isLoadError, loadBackupCodec } from '@genshin-optimizer/common/util'
import { type ComponentType, createElement, lazy, useEffect } from 'react'
import { pageShown } from './reload'

export { isLoadError }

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
      load().catch((error) => {
        failedPages.add(renew)
        throw error
      })
    )
  const renew = () => {
    Page = create()
  }
  let Page = create()
  return () => {
    // Runs once the import has resolved: until then, the component suspends.
    useEffect(() => pageShown(path), [])
    return createElement(Page)
  }
}

// React.lazy keeps a failed import for good. Replace it only once its error is
// shown: React renders the page again before that, and would import in a loop.
const failedPages = new Set<() => void>()
export function renewFailedPages() {
  for (const renew of failedPages) renew()
  failedPages.clear()
}

/** The page of an address, such as `/characters` of `/characters/Anby`. */
export function pageOf(path: string) {
  return path.match(/^\/[^/?#]*/)?.[0] ?? '/'
}

export function prefetchRoute(path: string) {
  const route = pageOf(path)
  if (!Object.hasOwn(imports, route)) return
  // A speculative failure shouldn't break the current page. Navigation
  // still goes through React.lazy and handles import failures normally.
  void imports[route as keyof typeof imports]().catch(() => {})
}
