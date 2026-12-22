import type { Calculator, Tag } from '@genshin-optimizer/game-opt/engine'
import { createContext } from 'react'

/** Another build to compare the values of `CalcContext`'s build with. */
export type CompareBuild = {
  calc: Calculator
  /** What to call this build */
  name: string
  /** What to call the build it is compared with, i.e. `CalcContext`'s */
  currentName: string
  /**
   * Whether this build has the formula at all, rather than one that gives 0.
   * It may lack a hit that a piece of equipment adds.
   */
  has: (tag: Tag) => boolean
}

/**
 * Optional build comparison in field rows, and in the panel with their formula.
 * Memoize the value: every row reads it.
 */
export const CompareCalcContext = createContext<CompareBuild | null>(null)
