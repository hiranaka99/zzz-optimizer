import { optimizeAddress } from '@genshin-optimizer/zzz/util'
import { Box, Button, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

/** For an address that names nothing in the app, or an Agent it doesn't know. */
export function NotFound({ agent = false }: { agent?: boolean }) {
  const { t } = useTranslation('ui')
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        py: 6,
        px: 2,
        textAlign: 'center',
        alignItems: 'center',
      }}
    >
      <Typography variant="h5" component="h2">
        {t('notFound.title')}
      </Typography>
      <Typography>
        {t(agent ? 'notFound.agent' : 'notFound.address')}
      </Typography>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: 1,
        }}
      >
        <Button component={Link} nativeButton={false} to="/characters">
          {t('notFound.characters')}
        </Button>
        <Button component={Link} nativeButton={false} to={optimizeAddress()}>
          {t('notFound.optimize')}
        </Button>
      </Box>
    </Box>
  )
}
