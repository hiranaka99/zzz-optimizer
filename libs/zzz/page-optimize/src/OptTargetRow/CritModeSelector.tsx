import { DropdownButton } from '@genshin-optimizer/common/ui'
import type { critModeKey } from '@genshin-optimizer/zzz/db'
import { critModeKeys, getTeamFrame0 } from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
  useTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { Box, MenuItem } from '@mui/material'

// TODO: translation
const modeMap: Record<critModeKey, string> = {
  avg: 'Average',
  crit: 'Crit Hit',
  nonCrit: 'Non-Crit Hit',
  doubleCrit: 'Double Crit Hit',
}
export function CritModeSelector() {
  const { database } = useDatabaseContext()
  const character = useCharacterContext()!
  const critMode = useTeamSlice(
    character.key,
    (team) => getTeamFrame0(team).critMode
  )!
  return (
    <DropdownButton
      title={
        <Box sx={{ textWrap: 'nowrap' }}>Hit mode: {modeMap[critMode]}</Box>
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
              database.teams.setFrame0(character.key, { critMode: k })
            }
          >
            {modeMap[k]}
          </MenuItem>
        ))}
    </DropdownButton>
  )
}
