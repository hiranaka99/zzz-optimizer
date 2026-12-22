import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import type { ReactNode } from 'react'
import type { Document } from './document'

export type UISheetElement = {
  img?: string
  title: ReactNode
  subtitle?: ReactNode
  documents: Document[]
  /** Whether to leave the whole section out, e.g. until it is unlocked */
  hidden?: (calc: Calculator) => boolean
}

export type UISheet<T extends string> = Partial<Record<T, UISheetElement>>
