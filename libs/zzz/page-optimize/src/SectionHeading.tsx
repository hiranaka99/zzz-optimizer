import { Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

export function SectionHeading({
  title,
  adornment,
}: {
  title: string
  adornment?: ReactNode
}) {
  const { t } = useTranslation('page_optimize')
  return (
    <Typography
      variant="h6"
      component="h2"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        fontWeight: 700,
        mb: 0.75,
      }}
    >
      {t(title)}
      {adornment}
    </Typography>
  )
}
