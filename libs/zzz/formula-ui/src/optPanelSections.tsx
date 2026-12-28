import {
  commonDefIcon,
  mindscapeDefIcon,
} from '@genshin-optimizer/zzz/assets/common'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { Box, IconButton, ListSubheader } from '@mui/material'
import type { ReactNode } from 'react'
import type {
  OptFieldSectionKey,
  useOptCategoryCollapse,
} from './hooks/useOptCategoryCollapse'

export function talentSheetElementLabel(key: string): string {
  const match = /^m(\d)$/.exec(key)
  if (match) return `Mindscape ${match[1]}`
  if (key === 'core') return 'Core'
  if (key === 'potential') return 'Potential'
  return key
}

export function talentSheetElementIcon(key: string): string | undefined {
  if (key === 'core' || key === 'potential') return commonDefIcon('coreFlat')
  const match = /^m(\d)$/.exec(key)
  if (match) return mindscapeDefIcon(Number(match[1]) as 1 | 2 | 3 | 4 | 5 | 6)
  return undefined
}

export function OptCollapsibleSectionHeader({
  sectionKey,
  collapse,
  children,
}: {
  collapse: ReturnType<typeof useOptCategoryCollapse>
  sectionKey: OptFieldSectionKey
  children: ReactNode
}) {
  if (!collapse) {
    return (
      <ListSubheader
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          lineHeight: 2,
          bgcolor: 'background.paper',
        }}
      >
        {children}
      </ListSubheader>
    )
  }

  const collapsed = collapse.isCollapsed(sectionKey)
  return (
    <ListSubheader
      disableSticky
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 0.5,
        lineHeight: 2,
        bgcolor: 'background.paper',
        cursor: 'pointer',
        pr: 0.5,
      }}
      onClick={(e) => {
        e.stopPropagation()
        collapse.toggleCollapsed(sectionKey)
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
        {children}
      </Box>
      <IconButton
        size="small"
        aria-label={collapsed ? 'Expand section' : 'Collapse section'}
        onClick={(e) => {
          e.stopPropagation()
          collapse.toggleCollapsed(sectionKey)
        }}
      >
        {collapsed ? (
          <ExpandMoreIcon fontSize="small" />
        ) : (
          <ExpandLessIcon fontSize="small" />
        )}
      </IconButton>
    </ListSubheader>
  )
}
