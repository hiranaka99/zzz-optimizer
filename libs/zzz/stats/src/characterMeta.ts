import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { CharacterDatum } from './char'
import metadata from './characterMeta_gen.json'

export type CharacterMeta = Pick<
  CharacterDatum,
  'id' | 'rarity' | 'attribute' | 'specialty' | 'faction'
>

export function getCharacterMeta(key: CharacterKey): CharacterMeta {
  return metadata[key] as CharacterMeta
}
