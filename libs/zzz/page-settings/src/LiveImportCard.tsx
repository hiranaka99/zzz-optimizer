import { CardThemed } from '@genshin-optimizer/common/ui'
import { useLiveImport } from '@genshin-optimizer/zzz/db-ui'
import {
  CardContent,
  FormControlLabel,
  Switch,
  Typography,
} from '@mui/material'
import { useTranslation } from 'react-i18next'

export function LiveImportCard() {
  const { t } = useTranslation('page_settings')
  const { enabled, setEnabled, status, activeOrigin } = useLiveImport()
  return (
    <CardThemed bgt="light">
      <CardContent>
        <FormControlLabel
          label={t('liveImport.title')}
          control={
            <Switch
              checked={enabled}
              disabled={status === 'unsupported'}
              onChange={(event) => setEnabled(event.target.checked)}
            />
          }
        />
        <Typography role="status" variant="body2" color="text.secondary">
          {status === 'standby' && activeOrigin
            ? t('liveImport.otherTab', { origin: activeOrigin })
            : t(`liveImport.${status}`)}
        </Typography>
      </CardContent>
    </CardThemed>
  )
}
