import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { Calculator } from '@genshin-optimizer/zzz/formula'
import { own } from '@genshin-optimizer/zzz/formula'
import {
  type CatalogJoinedRow,
  groupJoinedRows,
  joinCatalogRows,
} from '../catalogListing'
import {
  type AbilityFieldsBySkill,
  abilityFieldsBySkillFromRows,
} from '../catalogRowField'
import type { TalentSheetElementKey } from '../char/consts'

const emptyGrouped = {
  rows: [] as CatalogJoinedRow[],
  abilityFieldsBySkill: {} as AbilityFieldsBySkill,
  statRows: [] as CatalogJoinedRow[],
  otherRows: [] as CatalogJoinedRow[],
  categorySections: [] as Array<{
    category: TalentSheetElementKey
    rows: CatalogJoinedRow[]
  }>,
}

const catalogs = new WeakMap<
  Calculator,
  Map<CharacterKey, typeof emptyGrouped>
>()

/** Share each live listing across stats, target selectors and mechanics displays. */
export function useCharCatalogRows(
  charKey: CharacterKey | undefined,
  calc: Calculator | null | undefined
) {
  if (!charKey || !calc) return emptyGrouped
  let byCharacter = catalogs.get(calc)
  if (!byCharacter) {
    byCharacter = new Map()
    catalogs.set(calc, byCharacter)
  }
  const cached = byCharacter.get(charKey)
  if (cached) return cached
  const rows = joinCatalogRows(charKey, calc.listFormulas(own.listing.formulas))
  const catalog = {
    rows,
    abilityFieldsBySkill: abilityFieldsBySkillFromRows(rows),
    ...groupJoinedRows(rows),
  }
  byCharacter.set(charKey, catalog)
  return catalog
}
