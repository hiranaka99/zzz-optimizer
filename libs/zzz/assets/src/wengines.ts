import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import phases from './common/phases'
import wengines from './gen/wengines'

export { wengineThumbnail } from './wengineThumbnails.mjs'

export type WenginePhaseKey =
  | 'p1'
  | 'p2'
  | 'p3'
  | 'p4'
  | 'p5'
  | 'singlePhase'
  | 'singleNonPhase'

export function wengineAsset(wk: WengineKey, asset: 'icon' | 'big') {
  return (wengines[wk]?.[asset] ?? '') as string
}

export function wenginePhaseIcon(pk: WenginePhaseKey) {
  return pk ? phases[pk] : ''
}
