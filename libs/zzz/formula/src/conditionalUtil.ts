import type { IConditionalData } from '@genshin-optimizer/game-opt/engine'
import type { Sheet } from './data/util'
import { conditionals } from './meta'

export function getConditional(sheet: Sheet, condKey: string) {
  return (conditionals as any)[sheet]?.[condKey] as IConditionalData | undefined
}

/** One value per frame, shared by the main agent and teammate controls. */
export function isSharedConditional(sheet: string, condKey: string) {
  return sheet === 'anomaly' && condKey === 'windswept'
}
