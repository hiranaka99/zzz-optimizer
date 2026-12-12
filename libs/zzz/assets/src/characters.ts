import type { AssetDataType } from '@genshin-optimizer/zzz/assets-data'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import chars from './gen/chars'

export function characterAsset(
  ck: CharacterKey,
  asset: keyof AssetDataType['chars'][CharacterKey]
) {
  return (chars[ck]?.[asset] ?? '') as string
}
