import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import phases from './common/phases'
import wengines from './gen/wengines'

export { wengineThumbnail } from './wengineThumbnails.mjs'

export type WenginePhaseKey = keyof typeof phases

export function wengineAsset(wk: WengineKey, asset: 'icon' | 'big') {
  return wengines[wk][asset]
}

export function wenginePhaseIcon(pk: WenginePhaseKey) {
  return phases[pk]
}
