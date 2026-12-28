import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { Calculator } from '@genshin-optimizer/zzz/formula'
import {
  type CatalogJoinedRow,
  groupJoinedRows,
  liveCatalogRows,
} from '../catalogListing'
import { abilityFieldsBySkillFromRows } from '../catalogRowField'

function catalogFromRows(rows: CatalogJoinedRow[]) {
  return {
    rows,
    abilityFieldsBySkill: abilityFieldsBySkillFromRows(rows),
    ...groupJoinedRows(rows),
  }
}

const emptyGrouped = catalogFromRows([])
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
  const catalog = catalogFromRows(liveCatalogRows(charKey, calc))
  byCharacter.set(charKey, catalog)
  return catalog
}
