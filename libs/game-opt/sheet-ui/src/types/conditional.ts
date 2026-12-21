import type {
  Calculator,
  IConditionalData,
} from '@genshin-optimizer/game-opt/engine'
import type { ReactNode } from 'react'
import type { Field } from './field'
import type { Header } from './header'

export type Conditional = {
  metadata: IConditionalData
  label: ReactNode | ((calc: Calculator, value: number) => ReactNode)
  badge?: ReactNode | ((calc: Calculator, value: number) => ReactNode)
  header?: Header
  fields?: Field[]
  targeted?: boolean
  /** Show this conditional on teammate team-buff panels. */
  teamBuff?: boolean
  /**
   * The list option that unset stands for. The menu then offers that option
   * once instead of a separate unset entry, and choosing it unsets the value.
   */
  unsetOption?: string
}
