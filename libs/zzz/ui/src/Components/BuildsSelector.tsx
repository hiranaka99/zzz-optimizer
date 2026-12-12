import { maxBuildsToShowList } from '@genshin-optimizer/zzz/db'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { MenuItem, Select } from '@mui/material'
import { useTranslation } from 'react-i18next'

export function BuildsSelector({
  maxBuildsToShow,
  optConfigId,
}: {
  maxBuildsToShow: number
  optConfigId: string
}) {
  const { database } = useDatabaseContext()
  const { t } = useTranslation('page_optimize')
  return (
    <Select
      size="small"
      inputProps={{ 'aria-label': t('buildLimit') }}
      title={t('buildDropdownDesc')}
      value={maxBuildsToShow}
      onChange={(event) =>
        database.optConfigs.set(optConfigId, {
          maxBuildsToShow: Number(event.target.value),
        })
      }
    >
      {maxBuildsToShowList.map((n) => (
        <MenuItem key={n} value={n}>
          {t('build', { count: n })}
        </MenuItem>
      ))}
    </Select>
  )
}
