import type { FilterConfigs, SortConfigs } from '@genshin-optimizer/common/util'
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
import { getCharStat } from '@genshin-optimizer/zzz/stats'
export const characterSortKeys = ['new', 'level', 'rarity', 'name'] as const
export type CharacterSortKey = (typeof characterSortKeys)[number]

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
    rarity: (ck) => getCharStat(ck).rarity ?? 0,
  }
}

export const characterFilterKeys = [
  'attribute',
  'specialtyType',
  'rarity',
  'name',
  'new',
] as const
export type CharacterFilterKey = (typeof characterFilterKeys)[number]

export type CharacterFilterConfigs = FilterConfigs<
  CharacterFilterKey,
  CharacterKey
>

function normalizeName(value: string) {
  return value.toLowerCase().replace(/[\s\p{P}]/gu, '')
}

export function characterFilterConfigs(
  database: ZzzDatabase,
  names: Record<CharacterKey, string>
): CharacterFilterConfigs {
  return {
    attribute: (ck, filter) => filter.includes(getCharStat(ck).attribute),
    specialtyType: (ck, filter) => filter.includes(getCharStat(ck).specialty),
    rarity: (ck, filter) => filter.includes(getCharStat(ck).rarity),
    name: (ck, filter = '') => {
      const query = normalizeName(filter)
      return (
        !query ||
        normalizeName(names[ck]).includes(query) ||
        normalizeName(ck).includes(query)
      )
    },
    new: (ck, filter) =>
      filter === undefined ||
      filter === (database.chars.get(ck as CharacterKey) ? 'no' : 'yes'),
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
