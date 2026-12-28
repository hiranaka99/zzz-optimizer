import { isLoadError } from '@genshin-optimizer/common/util'
import type { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  downloadDatabase,
  downloadStoredEntries,
  useDatabaseContext,
  useOutdated,
} from '@genshin-optimizer/zzz/db-ui'
import Download from '@mui/icons-material/Download'
import Refresh from '@mui/icons-material/Refresh'
import { Alert, Box, Button } from '@mui/material'
import { useTranslation } from 'react-i18next'

/**
 * Shown in place of a page or of the whole app. Another file may be the one
 * that is missing, so only use code and translations loaded at startup.
 */
export function ErrorMessage({ error }: { error?: unknown }) {
  const { t } = useTranslation('ui')
  // Outside the provider there is no open database.
  const database: ZzzDatabase | undefined = useDatabaseContext().database
  const outdated = useOutdated()
  let text = 'error.unexpected'
  // With an open database, OutdatedMessage tells the player instead.
  if (outdated && !database) text = 'error.newerData'
  else if (isLoadError(error)) text = 'error.load'
  const download = () => {
    if (database)
      try {
        downloadDatabase(database)
        return
      } catch (error) {
        console.error(error)
      }
    downloadStoredEntries()
  }
  return (
    <Alert severity="error" sx={{ my: 1 }}>
      {t(text)}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
        <Button startIcon={<Refresh />} onClick={() => location.reload()}>
          {t('error.reload')}
        </Button>
        <Button color="info" startIcon={<Download />} onClick={download}>
          {t('error.download')}
        </Button>
      </Box>
    </Alert>
  )
}
