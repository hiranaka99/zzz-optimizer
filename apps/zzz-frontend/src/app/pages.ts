import { loadBackupCodec } from '@genshin-optimizer/common/util'
import { type ComponentType, lazy } from 'react'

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
  return lazy(
    imports[path] as unknown as () => Promise<{ default: ComponentType }>
  )
}

export function prefetchRoute(path: string) {
  const route = path.match(/^\/[^/?#]*/)?.[0] ?? '/'
  if (!Object.hasOwn(imports, route)) return
  // A speculative failure shouldn't break the current page. Navigation
  // still goes through React.lazy and handles import failures normally.
  void imports[route as keyof typeof imports]().catch(() => {})
}
