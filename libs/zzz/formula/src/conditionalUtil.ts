import type { IConditionalData } from '@genshin-optimizer/game-opt/engine'
import type { Sheet } from './data/util'
import { conditionalCatalog, conditionalRules } from './meta/conditionalCatalog'

const bySheet: Partial<Record<Sheet, Record<string, number>>> =
  conditionalCatalog

export function getConditional(
  sheet: Sheet,
  name: string
): IConditionalData | undefined {
  const rules = bySheet[sheet]
  if (!rules || !Object.hasOwn(rules, name)) return undefined
  return { sheet, name, ...conditionalRules[rules[name]] }
}

/** Whether any effect of a sheet has to be switched on by the player. */
export const hasConditionals = (sheet: Sheet) => !!bySheet[sheet]

export { isSharedConditional } from './persistence'
