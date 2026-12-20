import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { createContext } from 'react'

/** Optional snapshot for sheets whose conditional labels and available buffs
 * depend only on team structure. Values and field calculations stay live. */
export const SheetStructureContext = createContext<Calculator | null>(null)

export type CondValue = {
  sheet: string
  condKey: string
  condValue: number
  src: string
  dst: string | null
}
export const ConditionalValuesContext = createContext<Array<CondValue>>([])
