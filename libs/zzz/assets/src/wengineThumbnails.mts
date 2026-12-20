/// <reference types="vite/client" />
import type { WengineKey } from '@genshin-optimizer/zzz/consts'

const thumbnails = import.meta.glob<string>('./gen/wengines/*/icon.png', {
  eager: true,
  query: '?thumbnail',
  import: 'default',
})

export function wengineThumbnail(key: WengineKey) {
  return thumbnails[`./gen/wengines/${key}/icon.png`]
}
