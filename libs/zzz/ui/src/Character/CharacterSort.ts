import type { SortConfigs } from '@genshin-optimizer/common/util'
import {
  type AttributeKey,
  allAttributeKeys,
  allCharacterRarityKeys,
  allSpecialtyKeys,
  type CharacterKey,
  type CharacterRarityKey,
  type SpecialtyKey,
} from '@genshin-optimizer/zzz/consts'
import type { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
export const characterSortKeys = ['new', 'level', 'rarity', 'name'] as const
export type CharacterSortKey = (typeof characterSortKeys)[number]

// sortFunction subtracts numeric values in the opposite order to strings.
const rarityRank = { A: 1, S: 0 }

export function characterSortConfigs(
  database: ZzzDatabase,
  nameOrder: Record<CharacterKey, number>
): SortConfigs<CharacterSortKey, CharacterKey> {
  return {
    new: (ck) => (database.chars.get(ck as CharacterKey) ? 0 : 1),
    name: (ck) => nameOrder[ck],
    level: (ck) => {
      const char = database.chars.get(ck as CharacterKey)
      return char ? char.level * (char.promotion + 1) : 0
    },
    rarity: (ck) => rarityRank[getCharacterMeta(ck).rarity],
  }
}

export const characterSortMap: Partial<
  Record<CharacterSortKey, CharacterSortKey[]>
> = {
  name: ['name'],
  level: ['level', 'rarity', 'name'],
  rarity: ['rarity', 'level', 'name'],
}

export const initialCharacterDisplayState = (): {
  sortType: CharacterSortKey
  ascending: boolean
  specialtyType: SpecialtyKey[]
  attribute: AttributeKey[]
  rarity: CharacterRarityKey[]
  pageIndex: number
} => ({
  sortType: characterSortKeys[0],
  ascending: false,
  specialtyType: [...allSpecialtyKeys],
  attribute: [...allAttributeKeys],
  rarity: [...allCharacterRarityKeys],
  pageIndex: 0,
})
