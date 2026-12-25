import { DropdownButton } from '@genshin-optimizer/common/ui'
import { critModeKeys } from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
  useTargetSetting,
} from '@genshin-optimizer/zzz/db-ui'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { Box, MenuItem } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { hitModeId } from '../optimizeSections'

export function CritModeSelector() {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const character = useCharacterContext()!
  const critMode = useTargetSetting(character.key, 'critMode')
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
          getCharacterMeta(character.key).specialty === 'armorer'
            ? true
            : k !== 'doubleCrit'
        )
        .map((k) => (
          <MenuItem
            key={k}
            selected={critMode === k}
            disabled={critMode === k}
            onClick={() =>
              database.teams.setTargetSettings(character.key, { critMode: k })
            }
          >
            {t(`hitModes.${k}`)}
          </MenuItem>
        ))}
    </DropdownButton>
  )
}
