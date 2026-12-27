import {
  zodBoolean,
  zodEnumWithDefault,
  zodFilteredArray,
} from '@genshin-optimizer/common/database'
import {
  allLocationKeys,
  allSpecialtyKeys,
  allWengineRarityKeys,
} from '@genshin-optimizer/zzz/consts'
import { z } from 'zod'
import type { ZzzDatabase } from '../Database'
import { DataEntry } from '../DataEntry'

const wengineSortKeys = ['level', 'rarity', 'name'] as const
export type WengineSortKey = (typeof wengineSortKeys)[number]

const displayWengineSchema = z.object({
  sortType: zodEnumWithDefault(wengineSortKeys, 'level'),
  ascending: zodBoolean(),
  rarity: zodFilteredArray(allWengineRarityKeys),
  specialty: zodFilteredArray(allSpecialtyKeys),
  locked: zodFilteredArray(['locked', 'unlocked'] as const),
  showEquipped: zodBoolean(true),
  showInventory: zodBoolean(true),
  locations: zodFilteredArray(allLocationKeys, []),
})
export type IDisplayWengine = z.infer<typeof displayWengineSchema>

const resetSchema = displayWengineSchema.omit({
  sortType: true,
  ascending: true,
})

export class DisplayWengineEntry extends DataEntry<
  'display_wengine',
  IDisplayWengine
> {
  constructor(database: ZzzDatabase, initial?: IDisplayWengine) {
    super(
      database,
      'display_wengine',
      () => displayWengineSchema.parse({}),
      initial
    )
  }
  override validate(obj: unknown): IDisplayWengine | undefined {
    return displayWengineSchema.safeParse(obj).data
  }
  override set(
    value:
      | Partial<IDisplayWengine>
      | ((v: IDisplayWengine) => Partial<IDisplayWengine> | undefined)
      | { action: 'reset' }
  ): boolean {
    if ('action' in value) {
      if (value.action === 'reset') return super.set(resetSchema.parse({}))
      return false
    } else return super.set(value)
  }
}
