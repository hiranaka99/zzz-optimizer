import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import type { CharacterDatum } from './char'
import { rows } from './characterMeta_gen.json'

export type CharacterMeta = Pick<
  CharacterDatum,
  'id' | 'rarity' | 'attribute' | 'specialty' | 'faction'
>

const metadata = Object.fromEntries(
  rows.map(([id, rarity, attribute, specialty, faction], i) => [
    allCharacterKeys[i],
    { id, rarity, attribute, specialty, faction },
  ])
) as Record<CharacterKey, CharacterMeta>

export function getCharacterMeta(key: CharacterKey): CharacterMeta {
  return metadata[key]
}
