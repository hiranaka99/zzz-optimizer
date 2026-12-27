import {
  zodBoolean,
  zodEnumWithDefault,
  zodFilteredArray,
} from '@genshin-optimizer/common/database'
import {
  allAttributeKeys,
  allCharacterRarityKeys,
  allSpecialtyKeys,
} from '@genshin-optimizer/zzz/consts'
import { z } from 'zod'
import type { ZzzDatabase } from '../Database'
import { DataEntry } from '../DataEntry'

const persistedSortKeys = ['level', 'rarity', 'name'] as const

const displayCharacterSchema = z.object({
  sortType: zodEnumWithDefault(persistedSortKeys, 'level'),
  ascending: zodBoolean(),
  specialtyType: zodFilteredArray(allSpecialtyKeys),
  attribute: zodFilteredArray(allAttributeKeys),
  rarity: zodFilteredArray(allCharacterRarityKeys),
})
type IDisplayCharacterEntry = z.infer<typeof displayCharacterSchema>

export class DisplayCharacterEntry extends DataEntry<
  'display_character',
  IDisplayCharacterEntry
> {
  constructor(database: ZzzDatabase, initial?: IDisplayCharacterEntry) {
    super(
      database,
      'display_character',
      () => displayCharacterSchema.parse({}),
      initial
    )
  }
  override validate(obj: unknown): IDisplayCharacterEntry | undefined {
    return displayCharacterSchema.safeParse(obj).data
  }
}
