import { CardThemed } from '@genshin-optimizer/common/ui'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { Box, Button, CardContent, Stack, Typography } from '@mui/material'
import { type ReactNode, type RefObject, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { OptTargetHandle } from '../OptTargetRow'

/** A section that starts closed. Its content only exists while it is open. */
export function ExpandablePanel({
  title,
  icon,
  children,
}: {
  title: string
  icon: ReactNode
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const contentId = useId()
  return (
    <CardThemed role="region" aria-labelledby={titleId}>
      <CardContent sx={{ py: 1, '&:last-child': { pb: 1 } }}>
        <Typography component="h2" variant="h6" sx={{ fontWeight: 700 }}>
          <Button
            id={titleId}
            variant="text"
            color="inherit"
            aria-expanded={open}
            aria-controls={open ? contentId : undefined}
            startIcon={icon}
            endIcon={open ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            onClick={() => setOpen(!open)}
            sx={{ minHeight: 44, font: 'inherit' }}
          >
            {title}
          </Button>
        </Typography>
        {open && (
          <Stack id={contentId} spacing={1}>
            {children}
          </Stack>
        )}
      </CardContent>
    </CardThemed>
  )
}

/** Says what a panel can't work without, and leads there. */
export function MissingInput({
  message,
  action,
  onClick,
}: {
  message: string
  action: string
  onClick: () => void
}) {
  return (
    <Box
      sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}
    >
      <Typography>{message}</Typography>
      <Button
        variant="outlined"
        color="inherit"
        onClick={onClick}
        sx={{ minHeight: 44 }}
      >
        {action}
      </Button>
    </Box>
  )
}

/** Says that a panel has no target to work with, and opens the choice of one. */
export function MissingTarget({
  message,
  targetRef,
}: {
  message: string
  targetRef: RefObject<OptTargetHandle | null>
}) {
  const { t } = useTranslation('upgrades')
  return (
    <MissingInput
      message={message}
      action={t('chooseTarget')}
      onClick={() => {
        targetRef.current?.focus()
        targetRef.current?.click()
      }}
    />
  )
}
