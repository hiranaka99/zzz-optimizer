import type { TraceSource } from '@genshin-optimizer/game-opt/engine'
import type { ReactNode } from 'react'
import { createContext } from 'react'

export type StatSourceNameComponent = (_props: {
  source: TraceSource
}) => ReactNode

/**
 * Names what supplied part of a stat, and whose it is, e.g. a W-Engine. Every
 * source needs a name a player knows: fall back to a generic one, never a key.
 */
export const StatSourceNameContext = createContext<
  StatSourceNameComponent | undefined
>(undefined)
