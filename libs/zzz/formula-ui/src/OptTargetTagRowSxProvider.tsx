import type { Tag } from '@genshin-optimizer/game-opt/engine'
import { TagRowIdContext } from '@genshin-optimizer/game-opt/sheet-ui'
import { isFormulaSheet, STAT_SHEET } from '@genshin-optimizer/zzz/formula'
import { Box, type SxProps } from '@mui/material'
import type { ReactNode } from 'react'
import { useResolvedOptTarget } from './hooks'

/** Inset ring so opt-target rows show on striped `FieldDisplayList` rows. */
const optTargetRowSx = {
  boxShadow: '0px 0px 0px 2px rgba(0, 200, 0, 0.55) inset',
} as const

// Every dimension of a catalog field shares its sheet and name. A single
// selector on the workspace matches both catalog and mechanics rows.
function getTagRowId(tag: Tag) {
  const sheet = tag.name ? tag.sheet : STAT_SHEET
  const name = tag.name || tag.q
  if (!name || !isFormulaSheet(sheet)) return undefined
  return `${sheet}:${name}`
}

export function OptTargetTagRowSxProvider({
  children,
}: {
  children: ReactNode
}) {
  const { hits } = useResolvedOptTarget()
  const sx: Record<string, SxProps> = {}
  for (const { ref } of hits)
    if (ref) sx[`& [data-tag-row="${ref.sheet}:${ref.name}"]`] = optTargetRowSx

  return (
    <TagRowIdContext.Provider value={getTagRowId}>
      <Box sx={sx as SxProps}>{children}</Box>
    </TagRowIdContext.Provider>
  )
}
