import type { Tag, TraceStat } from '@genshin-optimizer/game-opt/engine'
import type { ReactNode } from 'react'
import { createContext } from 'react'

/** How a stat below another one reads. Its value is shown apart from `name`. */
export type StatLabel = {
  name: ReactNode
  format: (value: number) => string
}

/** What a game knows about the stats that other stats are worked out from. */
export type NestedStats = {
  /**
   * Undefined for a stat that means nothing to a player, or that isn't one. The
   * stats it reads are shown in its place.
   */
  describe: (tag: Tag) => StatLabel | undefined
  /** Names the flat bonuses that a stat adds after its percentage bonuses. */
  describeFlat: (stat: Tag) => StatLabel
  /**
   * What a term of the stat's own formula, which isn't on any sheet, comes from,
   * given the stats that the term reads. Terms with the same `key` are added up.
   */
  derivedFrom: (
    stat: Tag,
    reads: readonly TraceStat[]
  ) => DerivedFrom | undefined
}

export type DerivedFrom = {
  key: string
  name: ReactNode
  /** The complete tag of the one stat the terms make use of, if there is one. */
  stat?: Tag
}

/** Without it, stats still list their sources, but nothing opens further. */
export const NestedStatsContext = createContext<NestedStats | undefined>(
  undefined
)
