import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import bangboos from './gen/bangboos'

export function bangbooAsset(key: BangbooKey, asset: 'icon'): string {
  return bangboos[key][asset]
}
