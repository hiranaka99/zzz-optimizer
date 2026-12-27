import { Typography } from '@mui/material'
import type { TFunction } from 'i18next'
import { Trans } from 'react-i18next'

export function ShowingItem({
  numShowing,
  total,
  t,
  namespace,
}: {
  numShowing: number
  total: string
  t: TFunction<[string, string], undefined>
  namespace: string
}) {
  return (
    <Typography
      sx={{
        color: 'text.secondary',
      }}
    >
      <Trans
        t={t}
        ns={namespace}
        i18nKey="showingNum"
        count={numShowing}
        values={{ value: total }}
      >
        Showing <b>{'{{count}}'}</b> out of {'{{value}}'} Items
      </Trans>
    </Typography>
  )
}
