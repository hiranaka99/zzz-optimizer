import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  allSpecialtyKeys,
  type CharacterKey,
  type DiscSlotKey,
} from '@genshin-optimizer/zzz/consts'
import type {
  ICachedDisc,
  ICachedWengine,
  OptConfig,
} from '@genshin-optimizer/zzz/db'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'

/** Set rules are left out: they limit how discs combine, not which may be used. */
const equipmentFields = [
  'levelLow',
  'levelHigh',
  'useEquipped',
  'slot4',
  'slot5',
  'slot6',
  'optWengine',
  'wlevelLow',
  'wlevelHigh',
  'useEquippedWengine',
  'wEngineTypes',
] as const satisfies (keyof OptConfig)[]

type EquipmentFilters = Pick<OptConfig, (typeof equipmentFields)[number]>

export const getEquipmentFilters = (config: EquipmentFilters) =>
  objKeyMap(equipmentFields, (field) => config[field]) as EquipmentFilters

type WengineRangeFilters = Pick<
  EquipmentFilters,
  'wlevelLow' | 'wlevelHigh' | 'useEquippedWengine'
>

const inWengineRange = (
  characterKey: CharacterKey,
  filters: WengineRangeFilters,
  { level, location }: ICachedWengine
) =>
  level >= filters.wlevelLow &&
  level <= filters.wlevelHigh &&
  (!location || location === characterKey || filters.useEquippedWengine)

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
    wengines: wengines.filter((wengine) =>
      filters.optWengine
        ? inWengineRange(characterKey, filters, wengine) &&
          filters.wEngineTypes.includes(getWengineStat(wengine.key).type)
        : wengine.location === characterKey
    ),
  }
}

/** What choosing each specialty would allow, whichever are chosen now. */
export function countWenginesBySpecialty(
  characterKey: CharacterKey,
  filters: WengineRangeFilters,
  wengines: readonly ICachedWengine[]
) {
  const counts = objKeyMap(allSpecialtyKeys, () => 0)
  for (const wengine of wengines)
    if (inWengineRange(characterKey, filters, wengine))
      counts[getWengineStat(wengine.key).type]++
  return counts
}

export function missingDiscSlot(
  discsBySlot: Record<DiscSlotKey, ICachedDisc[]>
) {
  return allDiscSlotKeys.find((slot) => !discsBySlot[slot].length)
}
