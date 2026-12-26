import type { FilterConfigs, SortConfigs } from '@genshin-optimizer/common/util'
import { objKeyMap } from '@genshin-optimizer/common/util'
import { allWengineKeys, type WengineKey } from '@genshin-optimizer/zzz/consts'
import type { WengineSortKey } from '@genshin-optimizer/zzz/db'
import type { IWengine } from '@genshin-optimizer/zzz/schema'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'

// Numeric sort keys run in reverse of string keys in sortFunction.
const rarityRank = { A: 2, B: 1, S: 0 }

export function wengineSortConfigs(
  names: Record<WengineKey, string>,
  nameLocale?: string
): SortConfigs<WengineSortKey, IWengine> {
  // Explicit Name sort uses the active language. Level and rarity break
  // ties in the default locale, in the original string sort direction.
  const { compare } = new Intl.Collator(nameLocale)
  const sorted = [...allWengineKeys].sort((a, b) => compare(names[a], names[b]))
  let rank = 0
  const nameOrder = objKeyMap(sorted, (key, i) => {
    if (i && compare(names[sorted[i - 1]], names[key])) rank++
    return nameLocale ? rank : -rank
  })
  return {
    level: (we) => we.level * (we.modification + 1),
    rarity: (we) => rarityRank[getWengineStat(we.key).rarity],
    name: (we) => nameOrder[we.key],
  }
}

export function normalizeWengineName(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function matchesWengineName(name: string, query: string) {
  return (
    !query || normalizeWengineName(name).includes(normalizeWengineName(query))
  )
}

export function normalizedWengineNames(names: Record<WengineKey, string>) {
  return objKeyMap(allWengineKeys, (key) => normalizeWengineName(names[key]))
}

export function wengineFilterConfigs(
  names: Record<WengineKey, string>,
  includeKeys = false
): FilterConfigs<
  | 'rarity'
  | 'specialty'
  | 'name'
  | 'locked'
  | 'showInventory'
  | 'showEquipped'
  | 'locations',
  IWengine
> {
  const searchNames = normalizedWengineNames(names)
  const searchKeys = includeKeys
    ? objKeyMap(allWengineKeys, (key) => normalizeWengineName(key))
    : undefined
  // All copies in a pass share the same query. Keep accepting raw text
  // from callers without normalizing it once per saved copy.
  let previous = ''
  let query = ''
  return {
    rarity: (we, filter) => filter.includes(getWengineStat(we.key).rarity),
    specialty: (we, filter) => filter.includes(getWengineStat(we.key).type),
    name: ({ key }, input) => {
      if (!input) return true
      if (input !== previous) {
        previous = input
        query = normalizeWengineName(input)
      }
      return (
        searchNames[key].includes(query) || !!searchKeys?.[key].includes(query)
      )
    },
    locked: (we, filter) => {
      if (filter.includes('locked') && we.lock) return true
      if (filter.includes('unlocked') && !we.lock) return true
      return false
    },
    showEquipped: () => true, // Per character filtering is applied in `locations`
    showInventory: (we, filter) => (!we.location ? filter : true),
    locations: (we, filter, filters) =>
      we.location && !filters['showEquipped']
        ? filter.includes(we.location)
        : true,
  }
}

export const wengineSortMap: Partial<Record<WengineSortKey, WengineSortKey[]>> =
  {
    name: ['name'],
    level: ['level', 'rarity', 'name'],
    rarity: ['rarity', 'level', 'name'],
  }
