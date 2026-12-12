import type { FilterConfigs, SortConfigs } from '@genshin-optimizer/common/util'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import type { WengineSortKey } from '@genshin-optimizer/zzz/db'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'
import type { IWengine } from '@genshin-optimizer/zzz/zood'

export function wengineSortConfigs(
  names: Record<WengineKey, string>
): SortConfigs<WengineSortKey, IWengine> {
  return {
    level: (we) => we.level * (we.modification + 1),
    rarity: (we) => getWengineStat(we.key).rarity,
    name: (we) => names[we.key],
  }
}

function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function matchesWengineName(name: string, query: string) {
  return !query || normalizeName(name).includes(normalizeName(query))
}

export function wengineFilterConfigs(
  names: Record<WengineKey, string>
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
  return {
    rarity: (we, filter) => filter.includes(getWengineStat(we.key).rarity),
    specialty: (we, filter) => filter.includes(getWengineStat(we.key).type),
    name: (we, filter) => matchesWengineName(names[we.key], filter),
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
