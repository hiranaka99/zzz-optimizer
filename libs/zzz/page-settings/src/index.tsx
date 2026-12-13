import { LocalStorageUsageCard } from '@genshin-optimizer/common/react-util'
import { CardThemed } from '@genshin-optimizer/common/ui'
import { DatabaseCard } from '@genshin-optimizer/zzz/ui/settings'
import { Box, CardContent } from '@mui/material'
import { LiveImportCard } from './LiveImportCard'

export default function PageSettings() {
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
