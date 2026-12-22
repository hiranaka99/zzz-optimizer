import type { Tag } from '@genshin-optimizer/game-opt/engine'
import type { ReactNode } from 'react'

export type FormulaText = {
  name: ReactNode | undefined
  formula: ReactNode
  sheet: string | undefined
  prec: number

  deps: FormulaText[]
  /** The stats this formula names that can be opened to list their sources. */
  stats?: FormulaStat[]
  /** Set if this is the text of such a stat itself. */
  stat?: FormulaStat
}

/** A stat in a formula that can be opened to list what it is made of. */
export type FormulaStat = {
  /** The stat as the formula shows it, including its value */
  name: ReactNode
  /** Its complete tag, as `Calculator.traceStat` takes it */
  tag: Tag
  /** Prints a part of the stat the way the formula prints the stat */
  format: (value: number) => string
}
