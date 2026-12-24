import { Box, Typography } from '@mui/material'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'

/** What the numbers of upgrade candidates mean, and what they assume. */
export function UpgradeMethod() {
  const { t } = useTranslation('upgrades')
  const titleId = useId()
  return (
    <Box role="group" aria-labelledby={titleId}>
      <Typography id={titleId} variant="body2" sx={{ fontWeight: 700 }}>
        {t('method.title')}
      </Typography>
      <Box
        component="ul"
        sx={{ m: 0, pl: 2.5, maxWidth: '75ch', color: 'text.secondary' }}
      >
        {(['oneDisc', 'maxLevel', 'chances', 'newSubstat'] as const).map(
          (key) => (
            <Typography key={key} component="li" variant="body2">
              {t(`method.${key}`)}
              {key === 'chances' && ` ${t('method.assumeOdds')}`}
              {key === 'newSubstat' && ` ${t('method.assumeOrder')}`}
            </Typography>
          )
        )}
      </Box>
    </Box>
  )
}
