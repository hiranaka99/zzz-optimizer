import { ImgIcon } from '@genshin-optimizer/common/ui'
import {
  commonDefIcon,
  mindscapeDefIcon,
} from '@genshin-optimizer/zzz/assets/common'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { Box, IconButton, ListSubheader, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { type coreAndPotentialKeys, mindscapeLevels } from './char/consts'
import type {
  OptFieldSectionKey,
  useOptCategoryCollapse,
} from './hooks/useOptCategoryCollapse'

type TalentSection =
  | (typeof coreAndPotentialKeys)[number]
  | keyof typeof mindscapeLevels

export function talentSheetElementLabel(key: TalentSection) {
  if (key === 'core') return 'Core'
  if (key === 'potential') return 'Potential'
  return `Mindscape ${mindscapeLevels[key]}`
}

export function talentSheetElementIcon(key: TalentSection) {
  if (key === 'core' || key === 'potential') return commonDefIcon('coreFlat')
  return mindscapeDefIcon(mindscapeLevels[key])
}

export function CharMechanicsSectionHeader({
  iconSrc,
  title,
  detail,
  wrap = false,
}: {
  wrap?: boolean
  iconSrc?: string
  title: ReactNode
  detail?: ReactNode
}) {
  return (
    <Box
      sx={(theme) => ({
        display: 'flex',
        alignItems: 'center',
        flexWrap: wrap ? 'wrap' : 'nowrap',
        columnGap: 1,
        px: 2,
        py: 1.25,
        borderBottom: `1px solid ${theme.palette.contentLight.light}`,
      })}
    >
      {iconSrc && <ImgIcon src={iconSrc} size={1.5} />}
      <Typography
        variant="h6"
        component="h3"
        sx={{ fontSize: '1.1rem', fontWeight: 700, lineHeight: 1.3 }}
      >
        {title}
      </Typography>
      {detail && (
        <Typography
          variant="body2"
          sx={{ ml: 'auto', color: 'text.secondary' }}
        >
          {detail}
        </Typography>
      )}
    </Box>
  )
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
