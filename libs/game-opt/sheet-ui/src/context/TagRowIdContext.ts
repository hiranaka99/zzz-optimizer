import type { Tag } from '@genshin-optimizer/game-opt/engine'
import { createContext } from 'react'

/** Stable row identity for selectors shared by a whole sheet. */
export const TagRowIdContext = createContext<
  ((tag: Tag) => string | undefined) | undefined
>(undefined)
