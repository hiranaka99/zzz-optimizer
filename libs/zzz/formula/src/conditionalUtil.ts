import type { IConditionalData } from '@genshin-optimizer/game-opt/engine'
import type { Sheet } from './data/util'
import { conditionals } from './meta/conditionals'

const bySheet: Partial<Record<Sheet, Record<string, IConditionalData>>> =
  conditionals

export function getConditional(sheet: Sheet, condKey: string) {
  return bySheet[sheet]?.[condKey]
}

/** One value per frame, shared by the main agent and teammate controls. */
export function isSharedConditional(sheet: string, condKey: string) {
  return (
    sheet === 'anomaly' &&
    (condKey === 'windswept' ||
      condKey === 'vortexWindsweptFirst' ||
      condKey === 'contaminatedAttribute')
  )
}
