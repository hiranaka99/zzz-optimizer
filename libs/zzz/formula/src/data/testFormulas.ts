import { objKeyMap } from '@genshin-optimizer/common/util'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import { normalizeSheetFormulaKeys } from '../formulaMeta'
import { formulaCatalog } from '../meta/formulaCatalog'

// Keep the established "hit:dimension" fixtures in the combat regression tests.
export const formulas = objKeyMap(allCharacterKeys, (key) =>
  normalizeSheetFormulaKeys(
    Object.values(formulaCatalog[key]!).flatMap(({ name, dims }) =>
      Object.values(dims).map((tag) => ({ name, tag }))
    )
  )
)
