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

export type EquipmentFilters = Pick<OptConfig, (typeof equipmentFields)[number]>

export const getEquipmentFilters = (config: EquipmentFilters) =>
  objKeyMap(equipmentFields, (field) => config[field]) as EquipmentFilters

type WengineRangeFilters = Pick<
  EquipmentFilters,
  'wlevelLow' | 'wlevelHigh' | 'useEquippedWengine'
>

/**
 * Whether a search may use gear that `wearer` has on. A search counts the buffs
 * of the squad's gear in every score, so it can't take that gear away as well.
 * Protected Agents keep their gear because the player chose so.
 */
const mayUseGearOf = (
  wearer: ICachedDisc['location'],
  characterKey: CharacterKey,
  keepsGear: readonly CharacterKey[],
  useEquipped: boolean
) =>
  !wearer ||
  wearer === characterKey ||
  (useEquipped && !keepsGear.includes(wearer))

const inWengineRange = (
  characterKey: CharacterKey,
  keepsGear: readonly CharacterKey[],
  filters: WengineRangeFilters,
  { level, location }: ICachedWengine
) =>
  level >= filters.wlevelLow &&
  level <= filters.wlevelHigh &&
  mayUseGearOf(location, characterKey, keepsGear, filters.useEquippedWengine)

/** Whether a search may use a disc, if its level doesn't matter. */
export const mayUseDisc = (
  characterKey: CharacterKey,
  keepsGear: readonly CharacterKey[],
  filters: Pick<EquipmentFilters, 'useEquipped' | 'slot4' | 'slot5' | 'slot6'>,
  { location, slotKey, mainStatKey }: ICachedDisc
) =>
  mayUseGearOf(location, characterKey, keepsGear, filters.useEquipped) &&
  (slotKey === '1' ||
    slotKey === '2' ||
    slotKey === '3' ||
    filters[`slot${slotKey}`].includes(mainStatKey))

/**
 * The gear that a search for `characterKey` may use.
 * @param keepsGear Squad members and protected Agents. The Agent being
 * optimized can always use their own gear.
 */
export function getEligibleEquipment(
  characterKey: CharacterKey,
  keepsGear: readonly CharacterKey[],
  filters: EquipmentFilters,
  discs: readonly ICachedDisc[],
  wengines: readonly ICachedWengine[]
) {
  const discsBySlot = objKeyMap(allDiscSlotKeys, (): ICachedDisc[] => [])
  for (const disc of discs) {
    if (disc.level < filters.levelLow || disc.level > filters.levelHigh)
      continue
    if (mayUseDisc(characterKey, keepsGear, filters, disc))
      discsBySlot[disc.slotKey].push(disc)
  }
  return {
    discsBySlot,
    missingSlot: missingDiscSlot(discsBySlot),
    wengines: wengines.filter((wengine) =>
      filters.optWengine
        ? inWengineRange(characterKey, keepsGear, filters, wengine) &&
          filters.wEngineTypes.includes(getWengineStat(wengine.key).type)
        : wengine.location === characterKey
    ),
  }
}

/** What choosing each specialty would allow, whichever are chosen now. */
export function countWenginesBySpecialty(
  characterKey: CharacterKey,
  keepsGear: readonly CharacterKey[],
  filters: WengineRangeFilters,
  wengines: readonly ICachedWengine[]
) {
  const counts = objKeyMap(allSpecialtyKeys, () => 0)
  for (const wengine of wengines)
    if (inWengineRange(characterKey, keepsGear, filters, wengine))
      counts[getWengineStat(wengine.key).type]++
  return counts
}

export function missingDiscSlot(
  discsBySlot: Record<DiscSlotKey, ICachedDisc[]>
) {
  return allDiscSlotKeys.find((slot) => !discsBySlot[slot].length)
}
