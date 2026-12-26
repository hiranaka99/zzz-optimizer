import { objKeyMap } from '@genshin-optimizer/common/util'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import { getConditional } from '../conditionalUtil'
import { normalizeSheetFormulaKeys } from '../formulaMeta'
import { conditionalCatalog } from '../meta/conditionalCatalog'
import { formulaCatalog } from '../meta/formulaCatalog'
import type { Sheet } from './util'

// Keep the established "hit:dimension" fixtures in the combat regression tests.
export const formulas = objKeyMap(allCharacterKeys, (key) =>
  normalizeSheetFormulaKeys(
    Object.values(formulaCatalog[key]!).flatMap(({ name, dims }) =>
      Object.values(dims).map((tag) => ({ name, tag }))
    )
  )
)

/** Every setting of a sheet, with the highest value of a counted one */
export const sheetSettings = (sheet: Sheet) =>
  Object.keys(
    (conditionalCatalog as Partial<Record<Sheet, object>>)[sheet] ?? {}
  ).map((name): { name: string; max?: number; list?: readonly string[] } => ({
    ...getConditional(sheet, name)!,
  }))
