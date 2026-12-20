import type {
  IBaseConditionalData,
  IConditionalData,
} from '@genshin-optimizer/game-opt/engine'
import type { Sheet } from './data/util'
import { conditionalCatalog } from './meta/conditionalCatalog'

const bySheet: Partial<Record<Sheet, Record<string, IBaseConditionalData>>> =
  conditionalCatalog

export function getConditional(
  sheet: Sheet,
  name: string
): IConditionalData | undefined {
  const rules = bySheet[sheet]
  if (!rules || !Object.hasOwn(rules, name)) return undefined
  return { sheet, name, ...rules[name] }
}

export { isSharedConditional } from './persistence'
