import type { Tag } from '@genshin-optimizer/game-opt/engine'
import type { SxProps, Theme } from '@mui/material'
import { createContext } from 'react'

/** Stable row identity for selectors shared by a whole sheet. */
export const TagRowIdContext = createContext<
  ((tag: Tag) => string | undefined) | undefined
>(undefined)

export type TagRowSxFunc = (tag: Tag) => SxProps<Theme> | undefined

export const TagRowSxContext = createContext<TagRowSxFunc | undefined>(
  undefined
)
