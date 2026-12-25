import {
  zodBoolean,
  zodClampedNumber,
  zodEnumWithDefault,
  zodFilteredArray,
  zodObjectSchema,
} from '@genshin-optimizer/common/database'
import {
  allDiscMainStatKeys,
  allDiscRarityKeys,
  allDiscSetKeys,
  allDiscSlotKeys,
  allDiscSubStatKeys,
  allLocationKeys,
} from '@genshin-optimizer/zzz/consts'
import { z } from 'zod'
import type { ZzzDatabase } from '../Database'
import { DataEntry } from '../DataEntry'

export const discSortKeys = ['newest', 'level', 'set', 'slot'] as const
export type DiscSortKey = (typeof discSortKeys)[number]

const filterOptionSchema = z.object({
  discSetKeys: zodFilteredArray(allDiscSetKeys, []),
  rarity: zodFilteredArray(allDiscRarityKeys),
  levelLow: zodClampedNumber(0, 15, 0),
  levelHigh: zodClampedNumber(0, 15, 15),
  slotKeys: zodFilteredArray(allDiscSlotKeys),
  mainStatKeys: zodFilteredArray(allDiscMainStatKeys, []),
  substats: zodFilteredArray(allDiscSubStatKeys, []),
  locations: zodFilteredArray(allLocationKeys, []),
  showEquipped: zodBoolean(true),
  showInventory: zodBoolean(true),
  locked: zodFilteredArray(['locked', 'unlocked'] as const),
  lines: zodFilteredArray([1, 2, 3, 4] as const),
})
export type FilterOption = z.infer<typeof filterOptionSchema>

export function initialFilterOption(): FilterOption {
  return filterOptionSchema.parse({})
}

const displayDiscSchema = z.object({
  filterOption: zodObjectSchema(filterOptionSchema),
  ascending: zodBoolean(),
  sortType: zodEnumWithDefault(discSortKeys, 'level'),
})
export type IDisplayDisc = z.infer<typeof displayDiscSchema>

export class DisplayDiscEntry extends DataEntry<
  'display_disc',
  'display_disc',
  IDisplayDisc,
  IDisplayDisc
> {
  constructor(database: ZzzDatabase, initial?: IDisplayDisc) {
    super(
      database,
      'display_disc',
      () => displayDiscSchema.parse({}),
      'display_disc',
      initial
    )
  }
  override validate(obj: unknown): IDisplayDisc | undefined {
    const result = displayDiscSchema.safeParse(obj)
    if (!result.success) return undefined
    const { sortType, ascending } = result.data
    // The stored direction was chosen for another order if that no longer exists.
    const known = sortType === (obj as Partial<IDisplayDisc>).sortType
    return { ...result.data, ascending: known && ascending }
  }
  override set(
    value:
      | Partial<IDisplayDisc>
      | ((v: IDisplayDisc) => Partial<IDisplayDisc> | undefined)
      | { action: 'reset' }
  ): boolean {
    if ('action' in value) {
      if (value.action === 'reset')
        return super.set({ filterOption: filterOptionSchema.parse({}) })
      return false
    } else return super.set(value)
  }
}
