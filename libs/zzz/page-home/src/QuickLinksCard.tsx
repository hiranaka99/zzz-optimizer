import { ZCard } from '@genshin-optimizer/zzz/ui/card'
import GitHub from '@mui/icons-material/GitHub'
import InsertLink from '@mui/icons-material/InsertLink'
import { Button, CardContent, CardHeader, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'

export default function QuickLinksCard() {
  const { t } = useTranslation('page_home')
  return (
    <ZCard>
      <CardHeader
        title={
          <Typography variant="h5">{t('quickLinksCard.title')}</Typography>
        }
        avatar={<InsertLink fontSize="large" />}
      />
      <CardContent>
        <Button
          color="primary"
          fullWidth
          startIcon={<GitHub />}
          component="a"
          nativeButton={false}
          href={process.env['NX_URL_GITHUB_GO']}
          target="_blank"
          rel="noreferrer"
        >
          GitHub
        </Button>
      </CardContent>
    </ZCard>
  )
}
