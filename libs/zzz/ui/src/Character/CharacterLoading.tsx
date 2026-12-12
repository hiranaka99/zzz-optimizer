import { Box, Skeleton, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'

// Keep this fallback independent of the lazy page and its translations.
export function CharacterLoading() {
  const { t } = useTranslation('ui')
  return (
    <Box>
      <Typography role="status" sx={{ py: 1 }}>
        {t('loadingCharacters')}
      </Typography>
      <Box
        aria-hidden
        sx={{
          display: 'grid',
          gap: 1,
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, 1fr)',
            lg: 'repeat(3, 1fr)',
          },
        }}
      >
        {(['xs', 'sm', 'lg'] as const).map((breakpoint) => (
          <Skeleton
            key={breakpoint}
            variant="rounded"
            height={280}
            sx={{ display: { xs: 'none', [breakpoint]: 'block' } }}
          />
        ))}
      </Box>
    </Box>
  )
}
