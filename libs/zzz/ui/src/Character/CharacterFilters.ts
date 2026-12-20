import {
  handleMultiSelect,
  objKeyMap,
  sortFunction,
} from '@genshin-optimizer/common/util'
import {
  type AttributeKey,
  allAttributeKeys,
  allCharacterKeys,
  allCharacterRarityKeys,
  allSpecialtyKeys,
  type CharacterKey,
  type CharacterRarityKey,
  type SpecialtyKey,
} from '@genshin-optimizer/zzz/consts'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { type RefObject, useDeferredValue, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { ActiveFilterChip } from '../Components/CommandBar'
import {
  type CharacterSortKey,
  characterSortConfigs,
  characterSortMap,
} from './CharacterSort'
import { useCharacterNames } from './CharacterTrans'

type CharacterFilters = {
  specialtyType: SpecialtyKey[]
  attribute: AttributeKey[]
  rarity?: CharacterRarityKey[]
}

function normalizeName(value: string) {
  return value.toLowerCase().replace(/[\s\p{P}]/gu, '')
}
const searchKeys = objKeyMap(allCharacterKeys, (key) => normalizeName(key))

export function useCharacterQuery(
  candidates: readonly CharacterKey[],
  preferences: CharacterFilters & {
    sortType: CharacterSortKey
    ascending: boolean
  },
  search: string,
  newFirst = false
) {
  const { database } = useDatabaseContext()
  const { names, nameOrder } = useCharacterNames()
  const searchNames = useMemo(
    () => objKeyMap(allCharacterKeys, (key) => normalizeName(names[key])),
    [names]
  )
  const deferredSearch = useDeferredValue(search)
  return useMemo(() => {
    const query = normalizeName(deferredSearch)
    const results = filterCharacters(
      candidates,
      preferences,
      (key) =>
        !query ||
        searchNames[key].includes(query) ||
        searchKeys[key].includes(query)
    )
    const sortKeys = characterSortMap[preferences.sortType] ?? []
    results.matches.sort(
      sortFunction(
        newFirst ? ['new', ...sortKeys] : sortKeys,
        preferences.ascending,
        characterSortConfigs(database, nameOrder),
        ['new']
      )
    )
    return { ...results, names }
  }, [
    candidates,
    preferences,
    deferredSearch,
    database,
    names,
    nameOrder,
    searchNames,
    newFirst,
  ])
}

/** Each option counts candidates matching the search and all other groups. */
function filterCharacters(
  candidates: readonly CharacterKey[],
  { specialtyType, attribute, rarity }: CharacterFilters,
  matchesName: (key: CharacterKey) => boolean
) {
  const matches: CharacterKey[] = []
  const charSpecialtyTotals = objKeyMap(allSpecialtyKeys, () => 0)
  const attributeTotals = objKeyMap(allAttributeKeys, () => 0)
  const rarityTotals = objKeyMap(allCharacterRarityKeys, () => 0)
  for (const key of candidates) {
    if (!matchesName(key)) continue
    const stats = getCharacterMeta(key)
    const specialtyMatches = specialtyType.includes(stats.specialty)
    const attributeMatches = attribute.includes(stats.attribute)
    const rankMatches = !rarity || rarity.includes(stats.rarity)
    if (attributeMatches && rankMatches) charSpecialtyTotals[stats.specialty]++
    if (specialtyMatches && rankMatches) attributeTotals[stats.attribute]++
    if (specialtyMatches && attributeMatches) {
      rarityTotals[stats.rarity]++
      if (rankMatches) matches.push(key)
    }
  }
  return { matches, charSpecialtyTotals, attributeTotals, rarityTotals }
}

const toggleSpecialty = handleMultiSelect([...allSpecialtyKeys])
const toggleAttribute = handleMultiSelect([...allAttributeKeys])
const toggleRank = handleMultiSelect([...allCharacterRarityKeys])

export function useCharacterFilterChips(
  { specialtyType, attribute, rarity }: CharacterFilters,
  search: string,
  setFilters: (changes: Partial<CharacterFilters>) => void,
  clearSearch: () => void,
  searchInput: RefObject<HTMLInputElement | null>
) {
  const { t } = useTranslation(['page_characters', 'page_wengine', 'sheet'])
  const chips: ActiveFilterChip[] = []
  function add(key: string, label: string, remove: () => void) {
    chips.push({
      key,
      label,
      removeLabel:
        key === 'search'
          ? t('page_wengine:inventory.clearSearch')
          : t('page_wengine:inventory.removeFilter', { label }),
      onDelete: () => {
        remove()
        searchInput.current?.focus()
      },
    })
  }
  if (search) add('search', search, clearSearch)
  if (specialtyType.length !== allSpecialtyKeys.length)
    for (const key of specialtyType)
      add(key, t(`page_wengine:specialty.${key}`), () =>
        setFilters({ specialtyType: toggleSpecialty(specialtyType, key) })
      )
  if (attribute.length !== allAttributeKeys.length)
    for (const key of attribute)
      add(key, t(`sheet:attributes.${key}`), () =>
        setFilters({ attribute: toggleAttribute(attribute, key) })
      )
  if (rarity && rarity.length !== allCharacterRarityKeys.length)
    for (const key of rarity)
      add(key, t('filter.rankName', { rank: key }), () =>
        setFilters({ rarity: toggleRank(rarity, key) })
      )
  return {
    chips,
    activeCount: chips.filter(({ key }) => key !== 'search').length,
  }
}
