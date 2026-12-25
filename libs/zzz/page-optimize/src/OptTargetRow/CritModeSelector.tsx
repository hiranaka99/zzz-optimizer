import { DropdownButton } from '@genshin-optimizer/common/ui'
import { critModeKeys } from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useTargetSetting,
} from '@genshin-optimizer/zzz/db-ui'
import { useSetupOwner } from '@genshin-optimizer/zzz/formula-ui'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { Box, MenuItem } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { hitModeId } from '../optimizeSections'

export function CritModeSelector() {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const key = useSetupOwner()!
  const critMode = useTargetSetting(key, 'critMode')
  return (
    <DropdownButton
      id={hitModeId}
      focusMenu
      title={
        <Box sx={{ textWrap: 'nowrap' }}>
          {t('hitMode', { mode: t(`hitModes.${critMode}`) })}
        </Box>
      }
      sx={{ px: 1.5, flexShrink: 0 }}
    >
      {critModeKeys
        .filter((k) =>
          getCharacterMeta(key).specialty === 'armorer'
            ? true
            : k !== 'doubleCrit'
        )
        .map((k) => (
          <MenuItem
            key={k}
            selected={critMode === k}
            disabled={critMode === k}
            onClick={() =>
              database.teams.setTargetSettings(key, { critMode: k })
            }
          >
            {t(`hitModes.${k}`)}
          </MenuItem>
        ))}
    </DropdownButton>
  )
}
