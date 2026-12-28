import { Stack, Typography } from '@mui/material'
import type { ReactNode } from 'react'

export function EmptyState({
  icon,
  title,
  children,
}: {
  icon?: ReactNode
  title: string
  children: ReactNode
}) {
  return (
    <Stack
      spacing={1.5}
      sx={{ py: 6, px: 2, textAlign: 'center', alignItems: 'center' }}
    >
      {icon}
      <Typography variant="h5" component="h2">
        {title}
      </Typography>
      {children}
    </Stack>
  )
}
