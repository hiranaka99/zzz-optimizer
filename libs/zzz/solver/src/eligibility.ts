import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  type CharacterKey,
  type DiscSlotKey,
} from '@genshin-optimizer/zzz/consts'
import type {
  ICachedDisc,
  ICachedWengine,
  OptConfig,
} from '@genshin-optimizer/zzz/db'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'

type EquipmentFilters = Pick<
  OptConfig,
  | 'levelLow'
  | 'levelHigh'
  | 'useEquipped'
  | 'slot4'
  | 'slot5'
  | 'slot6'
  | 'optWengine'
  | 'wlevelLow'
  | 'wlevelHigh'
  | 'useEquippedWengine'
  | 'wEngineTypes'
>

export function getEligibleEquipment(
  characterKey: CharacterKey,
  filters: EquipmentFilters,
  discs: readonly ICachedDisc[],
  wengines: readonly ICachedWengine[]
) {
  const discsBySlot = objKeyMap(allDiscSlotKeys, (): ICachedDisc[] => [])
  for (const disc of discs) {
    const { level, location, slotKey, mainStatKey } = disc
    if (level < filters.levelLow || level > filters.levelHigh) continue
    if (location && location !== characterKey && !filters.useEquipped) continue
    if (
      (slotKey === '4' || slotKey === '5' || slotKey === '6') &&
      !filters[`slot${slotKey}`].includes(mainStatKey)
    )
      continue
    discsBySlot[slotKey].push(disc)
  }
  return {
    discsBySlot,
    missingSlot: missingDiscSlot(discsBySlot),
    wengines: wengines.filter(({ level, location, key }) => {
      if (!filters.optWengine) return location === characterKey
      if (level < filters.wlevelLow || level > filters.wlevelHigh) return false
      if (location && location !== characterKey && !filters.useEquippedWengine)
        return false
      return filters.wEngineTypes.includes(getWengineStat(key).type)
    }),
  }
}

export function missingDiscSlot(
  discsBySlot: Record<DiscSlotKey, ICachedDisc[]>
) {
  return allDiscSlotKeys.find((slot) => !discsBySlot[slot].length)
}
