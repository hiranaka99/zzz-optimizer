import type { AssetDataType } from '@genshin-optimizer/zzz/assets-data'
import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import bangboos from './gen/bangboos'

export function bangbooAsset(
  key: BangbooKey,
  asset: keyof AssetDataType['bangboos'][BangbooKey]
): string {
  return bangboos[key][asset]
}
