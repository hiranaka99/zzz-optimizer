import { LocalStorageUsageCard } from '@genshin-optimizer/common/react-util'
import { CardThemed } from '@genshin-optimizer/common/ui'
import { registerEnglish } from '@genshin-optimizer/zzz/i18n'
import '@genshin-optimizer/zzz/i18n/inventory'
import { DatabaseCard } from '@genshin-optimizer/zzz/ui/settings'
import { Box, CardContent } from '@mui/material'
import { useTranslation } from 'react-i18next'
import page_settings from '../../localization/assets/locales/en/page_settings.json'
import { LiveImportCard } from './LiveImportCard'

registerEnglish({ page_settings })

export default function PageSettings() {
  useTranslation(['page_settings', 'common'])
  return (
    <CardThemed sx={{ my: 1 }}>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box
          sx={{
            maxWidth: '50%',
          }}
        >
          <LocalStorageUsageCard />
        </Box>
        <LiveImportCard />
        <DatabaseCard />
      </CardContent>
    </CardThemed>
  )
}
